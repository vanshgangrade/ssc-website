-- Some ballots let people pick every film they'd come for. Both columns only add to what is there:
-- existing polls stay one film each, and existing votes keep exactly what they say.

-- AlterTable
ALTER TABLE "Poll" ADD COLUMN "multi" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Vote" ADD COLUMN "alsoIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
