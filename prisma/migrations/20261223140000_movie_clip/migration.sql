-- Looping clips for the voting page, one per film on a ballot. Kept apart from "Movie" so that
-- queries for a film never drag its clip along.

-- CreateTable
CREATE TABLE "MovieClip" (
    "movieId" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "cols" INTEGER NOT NULL,
    "count" INTEGER NOT NULL,
    "fps" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MovieClip_pkey" PRIMARY KEY ("movieId")
);

-- AddForeignKey
ALTER TABLE "MovieClip" ADD CONSTRAINT "MovieClip_movieId_fkey" FOREIGN KEY ("movieId") REFERENCES "Movie"("id") ON DELETE CASCADE ON UPDATE CASCADE;
