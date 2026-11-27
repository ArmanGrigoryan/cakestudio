-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OWNER', 'STAFF');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('INQUIRY', 'QUOTE_SENT', 'CONFIRMED', 'IN_PRODUCTION', 'READY', 'COLLECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'STAFF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CakeSize" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameNl" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "servings" INTEGER NOT NULL,
    "basePriceCents" INTEGER NOT NULL,
    "leadDays" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "CakeSize_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Flavor" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameNl" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "priceDeltaCents" INTEGER NOT NULL DEFAULT 0,
    "allergens" TEXT[],
    "dietary" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Flavor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Filling" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameNl" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "priceDeltaCents" INTEGER NOT NULL DEFAULT 0,
    "allergens" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Filling_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Decoration" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameNl" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "extraLeadDays" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Decoration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Blackout" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "reason" TEXT,

    CONSTRAINT "Blackout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "id" INTEGER NOT NULL,
    "dailyCapacity" INTEGER NOT NULL DEFAULT 3,
    "closedWeekdays" TEXT NOT NULL DEFAULT '0,1',
    "maxAdvanceDays" INTEGER NOT NULL DEFAULT 120,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CakeOrder" (
    "id" TEXT NOT NULL,
    "orderNo" SERIAL NOT NULL,
    "token" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'INQUIRY',
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT NOT NULL,
    "customerPhone" TEXT,
    "sizeId" TEXT NOT NULL,
    "flavorId" TEXT NOT NULL,
    "fillingId" TEXT NOT NULL,
    "inscription" TEXT,
    "dietaryNote" TEXT,
    "requestNote" TEXT,
    "pickupDate" DATE NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "paymentNote" TEXT NOT NULL DEFAULT 'Simulated payment (demo)',
    "staffNote" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CakeOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CakeOrderDecoration" (
    "orderId" TEXT NOT NULL,
    "decorationId" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,

    CONSTRAINT "CakeOrderDecoration_pkey" PRIMARY KEY ("orderId","decorationId")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "CakeSize_slug_key" ON "CakeSize"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Flavor_slug_key" ON "Flavor"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Filling_slug_key" ON "Filling"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Decoration_slug_key" ON "Decoration"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Blackout_date_key" ON "Blackout"("date");

-- CreateIndex
CREATE UNIQUE INDEX "CakeOrder_orderNo_key" ON "CakeOrder"("orderNo");

-- CreateIndex
CREATE UNIQUE INDEX "CakeOrder_token_key" ON "CakeOrder"("token");

-- CreateIndex
CREATE INDEX "CakeOrder_pickupDate_status_idx" ON "CakeOrder"("pickupDate", "status");

-- AddForeignKey
ALTER TABLE "CakeOrder" ADD CONSTRAINT "CakeOrder_sizeId_fkey" FOREIGN KEY ("sizeId") REFERENCES "CakeSize"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CakeOrder" ADD CONSTRAINT "CakeOrder_flavorId_fkey" FOREIGN KEY ("flavorId") REFERENCES "Flavor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CakeOrder" ADD CONSTRAINT "CakeOrder_fillingId_fkey" FOREIGN KEY ("fillingId") REFERENCES "Filling"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CakeOrderDecoration" ADD CONSTRAINT "CakeOrderDecoration_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "CakeOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CakeOrderDecoration" ADD CONSTRAINT "CakeOrderDecoration_decorationId_fkey" FOREIGN KEY ("decorationId") REFERENCES "Decoration"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
