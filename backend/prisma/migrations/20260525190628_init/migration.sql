-- CreateTable
CREATE TABLE "brokers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "white_label_name" TEXT,
    "api_key_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "brokers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "traders" (
    "id" TEXT NOT NULL,
    "broker_id" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "dob" TIMESTAMP(3),
    "ssn_last4" TEXT,
    "address_line1" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postal_code" TEXT,
    "tax_id_hash" TEXT,
    "kyc_status" TEXT NOT NULL,
    "notes" TEXT,
    "audit_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "traders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "trader_id" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "account_type" TEXT NOT NULL,
    "balance" DECIMAL(18,2) NOT NULL,
    "buying_power" DECIMAL(18,2) NOT NULL,
    "max_position_size" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instruments" (
    "symbol" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "exchange" TEXT NOT NULL,
    "point_value_usd" DECIMAL(10,2) NOT NULL,
    "tick_size" DECIMAL(10,4) NOT NULL,
    "tick_value_usd" DECIMAL(10,2) NOT NULL,
    "initial_margin_usd" DECIMAL(10,2) NOT NULL,
    "maintenance_margin_usd" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "instruments_pkey" PRIMARY KEY ("symbol")
);

-- CreateTable
CREATE TABLE "fills" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "instrument_symbol" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "price" DECIMAL(12,4) NOT NULL,
    "filled_at" TIMESTAMP(3) NOT NULL,
    "order_id" TEXT NOT NULL,
    "liquidity" TEXT NOT NULL,
    "commission_usd" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "fills_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "traders_broker_id_id_idx" ON "traders"("broker_id", "id");

-- CreateIndex
CREATE INDEX "accounts_trader_id_idx" ON "accounts"("trader_id");

-- CreateIndex
CREATE INDEX "fills_account_id_filled_at_idx" ON "fills"("account_id", "filled_at");

-- CreateIndex
CREATE INDEX "fills_instrument_symbol_filled_at_idx" ON "fills"("instrument_symbol", "filled_at");

-- AddForeignKey
ALTER TABLE "traders" ADD CONSTRAINT "traders_broker_id_fkey" FOREIGN KEY ("broker_id") REFERENCES "brokers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_trader_id_fkey" FOREIGN KEY ("trader_id") REFERENCES "traders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fills" ADD CONSTRAINT "fills_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fills" ADD CONSTRAINT "fills_instrument_symbol_fkey" FOREIGN KEY ("instrument_symbol") REFERENCES "instruments"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;
