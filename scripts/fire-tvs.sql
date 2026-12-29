INSERT INTO fire_snapshots (ticker,period_end,basis,model,reported_on,source_url,inputs)
VALUES ('TVSMOTOR','2026-09-30','standalone','UE01-v1','2026-10-28','https://www.tvsmotor.com/api/InvestorDownloadData?ItemId=6abcca5a-e990-4612-91de-ea71a45b8777',
'{"current":{"units":1919005,"salesCr":17103.41,"ebitdaCr":2219,"eps":28.99,"patCr":1377.15,"margin":13.0},"prior":{"units":1506950,"salesCr":11905.43,"ebitdaCr":1507,"eps":19.02,"patCr":903.64,"margin":12.7}}')
ON CONFLICT(ticker,period_end,basis,model) DO NOTHING;
