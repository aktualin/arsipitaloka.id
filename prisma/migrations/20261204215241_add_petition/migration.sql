-- CreateEnum
CREATE TYPE "PetitionStatus" AS ENUM ('ON_REVIEW', 'PUBLISHED', 'DELETED');

-- CreateTable
CREATE TABLE "Petition" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "excerpt" TEXT,
    "body" TEXT,
    "coverUrl" TEXT,
    "decisionMaker" TEXT NOT NULL,
    "topic" TEXT NOT NULL DEFAULT 'lainnya',
    "location" TEXT,
    "goal" INTEGER NOT NULL DEFAULT 1000,
    "status" "PetitionStatus" NOT NULL DEFAULT 'ON_REVIEW',
    "reviewNote" TEXT,
    "publishedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "signatureCount" INTEGER NOT NULL DEFAULT 0,
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Petition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PetitionSignature" (
    "id" TEXT NOT NULL,
    "petitionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "signerName" TEXT NOT NULL,
    "signerEmail" TEXT NOT NULL,
    "comment" TEXT,
    "signatureImage" TEXT,
    "signatureHash" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PetitionSignature_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Petition_slug_key" ON "Petition"("slug");

-- CreateIndex
CREATE INDEX "Petition_status_publishedAt_idx" ON "Petition"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "Petition_topic_idx" ON "Petition"("topic");

-- CreateIndex
CREATE INDEX "Petition_authorId_idx" ON "Petition"("authorId");

-- CreateIndex
CREATE INDEX "PetitionSignature_petitionId_createdAt_idx" ON "PetitionSignature"("petitionId", "createdAt");

-- CreateIndex
CREATE INDEX "PetitionSignature_userId_idx" ON "PetitionSignature"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PetitionSignature_petitionId_userId_key" ON "PetitionSignature"("petitionId", "userId");

-- AddForeignKey
ALTER TABLE "Petition" ADD CONSTRAINT "Petition_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetitionSignature" ADD CONSTRAINT "PetitionSignature_petitionId_fkey" FOREIGN KEY ("petitionId") REFERENCES "Petition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetitionSignature" ADD CONSTRAINT "PetitionSignature_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
