-- The risk index: how strongly a signal scores (1, 0.5, 0 or unknown).
ALTER TABLE "Signal" ADD COLUMN "indicatorScore" DOUBLE PRECISION;
