import unittest
from decimal import Decimal
from scripts.sync_a3500 import reconcile
D='Fecha;A3500 ARS/USD\n2026-12-01;1600,0000\n'
M='Mes;Promedio diario A3500;Ruedas;TCNPM oficial disponible;Diferencia\n2026-12;1600,000000;1;;\n'
class SyncA3500(unittest.TestCase):
    def test_add_and_recalculate(self):
        d,m,s=reconcile(D,M,{'2026-12-01':Decimal('1600'),'2026-12-03':Decimal('1630')})
        self.assertIn('2026-12-03;1630,0000',d)
        self.assertNotIn('2026-12-02',d)
        self.assertIn('2026-12;1615,000000;2;;',m)
        self.assertEqual(s['added'],1)
        self.assertEqual(s['matched'],1)
    def test_existing_conflict_fails(self):
        with self.assertRaises(ValueError): reconcile(D,M,{'2026-12-01':Decimal('1601')})
    def test_idempotent(self):
        d,m,s=reconcile(D,M,{'2026-12-01':Decimal('1600')})
        self.assertEqual(d,D);self.assertEqual(m,M);self.assertEqual(s['added'],0)
    def test_preserve_unaffected_month(self):
        d,m,s=reconcile(D,M,{'2027-01-04':Decimal('1630')})
        self.assertIn(M.splitlines()[1],m)
        self.assertIn('2027-01;1630,000000;1;;',m)
if __name__=='__main__': unittest.main()
