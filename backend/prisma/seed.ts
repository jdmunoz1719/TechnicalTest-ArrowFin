/**
 * Seed script: loads the ArrowFin assessment dataset into PostgreSQL.
 * Run with: npx ts-node prisma/seed.ts
 *
 * PII handling note: this script reads PII from CSVs and writes to DB.
 * It does NOT log any PII fields — only record counts and IDs are printed.
 */

import { PrismaClient } from '@prisma/client';
import { parse } from 'csv-parse/sync';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

function readCsv(filename: string): Record<string, string>[] {
  const filePath = path.join(__dirname, '..', 'dataset', filename);
  const content = fs.readFileSync(filePath, 'utf-8');
  return parse(content, { columns: true, skip_empty_lines: true, trim: true });
}

async function main() {
  console.log('Seeding database...');

  // ── Brokers ──────────────────────────────────────────────────────────────
  const brokers = readCsv('brokers.csv');
  await prisma.broker.deleteMany();
  await prisma.broker.createMany({
    data: brokers.map((b) => ({
      id: b.id,
      name: b.name,
      type: b.type,
      whiteLabelName: b.white_label_name || null,
      apiKeyHash: b.api_key_hash,
      createdAt: new Date(b.created_at),
    })),
  });
  console.log(`✓ Brokers: ${brokers.length}`);

  // ── Instruments ───────────────────────────────────────────────────────────
  const instruments = readCsv('instruments.csv');
  await prisma.instrument.deleteMany();
  await prisma.instrument.createMany({
    data: instruments.map((i) => ({
      symbol: i.symbol,
      description: i.description,
      exchange: i.exchange,
      pointValueUsd: parseFloat(i.point_value_usd),
      tickSize: parseFloat(i.tick_size),
      tickValueUsd: parseFloat(i.tick_value_usd),
      initialMarginUsd: parseFloat(i.initial_margin_usd),
      maintenanceMarginUsd: parseFloat(i.maintenance_margin_usd),
    })),
  });
  console.log(`✓ Instruments: ${instruments.length}`);

  // ── Traders ───────────────────────────────────────────────────────────────
  // PII fields: firstName, lastName, email, phone, dob, ssnLast4,
  //             addressLine1, city, state, postalCode, taxIdHash
  // Notes fields contain embedded PII in some rows (see dataset README).
  // We store all fields as-is per the assessment instructions.
  // None of these fields are logged here.
  const traders = readCsv('traders.csv');
  await prisma.trader.deleteMany();
  await prisma.trader.createMany({
    data: traders.map((t) => ({
      id: t.id,
      brokerId: t.broker_id,
      firstName: t.first_name,
      lastName: t.last_name,
      email: t.email,
      phone: t.phone || null,
      dob: t.dob ? new Date(t.dob) : null,
      ssnLast4: t.ssn_last4 || null,
      addressLine1: t.address_line1 || null,
      city: t.city || null,
      state: t.state || null,
      postalCode: t.postal_code || null,
      taxIdHash: t.tax_id_hash || null,
      kycStatus: t.kyc_status,
      notes: t.notes || null,
      auditNotes: t.audit_notes || null,
      createdAt: new Date(t.created_at),
    })),
  });
  // Log count only — never log trader names, emails, or any PII
  console.log(`✓ Traders: ${traders.length}`);

  // ── Accounts ──────────────────────────────────────────────────────────────
  const accounts = readCsv('accounts.csv');
  await prisma.account.deleteMany();
  await prisma.account.createMany({
    data: accounts.map((a) => ({
      id: a.id,
      traderId: a.trader_id,
      accountNumber: a.account_number,
      accountType: a.account_type,
      balance: parseFloat(a.balance),
      buyingPower: parseFloat(a.buying_power),
      maxPositionSize: parseInt(a.max_position_size, 10),
      status: a.status,
      createdAt: new Date(a.created_at),
    })),
  });
  console.log(`✓ Accounts: ${accounts.length}`);

  // ── Fills ─────────────────────────────────────────────────────────────────
  const fills = readCsv('fills.csv');
  await prisma.fill.deleteMany();
  await prisma.fill.createMany({
    data: fills.map((f) => ({
      id: f.id,
      accountId: f.account_id,
      instrumentSymbol: f.instrument_symbol,
      side: f.side,
      quantity: parseInt(f.quantity, 10),
      price: parseFloat(f.price),
      filledAt: new Date(f.filled_at),
      orderId: f.order_id,
      liquidity: f.liquidity,
      commissionUsd: parseFloat(f.commission_usd),
    })),
  });
  console.log(`✓ Fills: ${fills.length}`);

  console.log('\nSeed complete. Database is ready.');
  console.log('\nSample logins for testing:');
  console.log('  T-001 / ACC-1001  (retail, BRK-ARWP, funded $52,480)');
  console.log('  T-004 / ACC-1005  (prop, BRK-PROP1, pro_plus $150,000)');
  console.log('  T-006 / ACC-1007  (prop, BRK-PROP2, funded $33,500)');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
