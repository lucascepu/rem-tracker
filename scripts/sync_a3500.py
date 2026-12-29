#!/usr/bin/env python3
"""Keep the official BCRA A3500 daily CSV and monthly means synchronized.

Only published A3500 observations are added; no SIOPEL substitution, no filling
holidays, and no automatic revision of previously stored official observations.
"""
import argparse
import datetime as dt
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path
import tempfile
import os
import urllib.request
import urllib.parse
from zoneinfo import ZoneInfo

ROOT=Path(__file__).resolve().parents[1]
DAILY=ROOT/'data/a3500-daily.csv'
MONTHLY=ROOT/'data/a3500-monthly.csv'
BASE='https://api.bcra.gob.ar/estadisticas/v4.0/monetarias'
TZ=ZoneInfo('America/Argentina/Buenos_Aires')
D4=Decimal('0.0001')
D6=Decimal('0.000001')

def decimal(value):
    return Decimal(str(value).replace(',','.'))

def format_decimal(value,step):
    return format(value.quantize(step,rounding=ROUND_HALF_UP),'f').replace('.',',')

def get(url):
    req=urllib.request.Request(url,headers={'Accept':'application/json','User-Agent':'REM-Tracker A3500 official sync'})
    with urllib.request.urlopen(req,timeout=40) as res:
        data=json.load(res,parse_float=Decimal)
    if data.get('status')!=200:
        raise ValueError('BCRA response not successful')
    return data

def fetch_series(start,end):
    meta=get(BASE+'?idVariable=5')
    desc=[r for r in meta.get('results',[]) if r.get('idVariable')==5]
    if len(desc)!=1 or ('referencia' not in desc[0].get('descripcion','').lower() and '3500' not in desc[0].get('descripcion','')):
        raise ValueError('BCRA variable 5 is not verified as reference FX')
    result=get(BASE+'/5?'+urllib.parse.urlencode({'desde':start.isoformat(),'hasta':end.isoformat(),'limit':1000,'offset':0}))
    groups=result['results']
    if len(groups)!=1 or groups[0]['idVariable']!=5:
        raise ValueError('Unexpected BCRA variable')
    raw=groups[0]['detalle']
    if len(raw)!=result['metadata']['resultset']['count']:
        raise ValueError('BCRA result count mismatch')
    rows={}
    for x in raw:
        d=x['fecha']
        value=decimal(x['valor'])
        if d in rows or not start<=dt.date.fromisoformat(d)<=end or not value.is_finite() or value<=0:
            raise ValueError('Invalid daily BCRA row: '+d)
        if value!=value.quantize(D4):
            raise ValueError('Unexpected precision: '+d)
        rows[d]=value
    return rows

def reconcile(daily_text,monthly_text,official):
    dlines=daily_text.strip().splitlines()
    header=dlines[0]
    previous={}
    for row in dlines[1:]:
        d,v=row.split(';')
        if d in previous:
            raise ValueError('Duplicate daily row: '+d)
        previous[d]=decimal(v)
    overlap=set(previous)&set(official)
    conflicts=[d for d in sorted(overlap) if previous[d]!=official[d]]
    if conflicts:
        raise ValueError('Previously published A3500 differs: '+', '.join(conflicts))
    adds={d:v for d,v in official.items() if d not in previous}
    if not adds:
        return daily_text,monthly_text,{'added':0,'matched':len(overlap),'latest':max(previous),'affected_months':[]}
    combined={**previous,**adds}
    # Preserve existing values byte-for-byte (including their published precision).
    raw_daily={line.split(';')[0]:line for line in dlines[1:]}
    for d,v in adds.items(): raw_daily[d]=d+';'+format_decimal(v,D4)
    next_daily=header+'\n'+'\n'.join(raw_daily[d] for d in sorted(raw_daily))+'\n'
    mlines=monthly_text.strip().splitlines()
    mheader=mlines[0]
    mrows={line.split(';')[0]:line for line in mlines[1:]}
    if len(mrows)!=len(mlines)-1:
        raise ValueError('Duplicate monthly row')
    months=sorted({d[:7] for d in adds})
    for m in months:
        vals=[v for d,v in combined.items() if d.startswith(m+'-')]
        mean=sum(vals)/Decimal(len(vals))
        old=mrows.get(m)
        tcnpm=old.split(';')[3] if old else ''
        difference=''
        if tcnpm:
            diff=mean-decimal(tcnpm)
            if abs(diff)>D4:
                raise ValueError('Monthly A3500 differs from official TCNPM '+m)
            difference=format_decimal(diff,D6)
        mrows[m]=';'.join([m,format_decimal(mean,D6),str(len(vals)),tcnpm,difference])
    next_monthly=mheader+'\n'+'\n'.join(mrows[m] for m in sorted(mrows))+'\n'
    return next_daily,next_monthly,{'added':len(adds),'matched':len(overlap),'latest':max(combined),'affected_months':months}

def replace(path,text):
    with tempfile.NamedTemporaryFile('w',encoding='utf-8',dir=path.parent,delete=False) as tmp:
        tmp.write(text); name=tmp.name
    os.replace(name,path)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--from-date',type=dt.date.fromisoformat)
    p.add_argument('--to-date',type=dt.date.fromisoformat)
    p.add_argument('--dry-run',action='store_true')
    args=p.parse_args()
    now=dt.datetime.now(TZ)
    end=args.to_date or (now.date() if now.time()>=dt.time(18) else now.date()-dt.timedelta(days=1))
    latest=dt.date.fromisoformat(DAILY.read_text().strip().splitlines()[-1].split(';')[0])
    start=args.from_date or min(latest-dt.timedelta(days=60),end)
    if start>end or end>now.date() or (end-start).days>730:
        raise ValueError('Invalid sync date range')
    official=fetch_series(start,end)
    if not official:
        raise ValueError('BCRA returned no observations')
    daily,monthly,summary=reconcile(DAILY.read_text(),MONTHLY.read_text(),official)
    print(json.dumps(summary,ensure_ascii=False))
    if not args.dry_run and summary['added']:
        replace(DAILY,daily)
        replace(MONTHLY,monthly)

if __name__=='__main__': main()
