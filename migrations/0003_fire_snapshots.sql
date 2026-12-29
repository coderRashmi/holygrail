CREATE TABLE IF NOT EXISTS fire_snapshots (
 ticker TEXT NOT NULL,
 period_end TEXT NOT NULL,
 basis TEXT NOT NULL,
 model TEXT NOT NULL,
 reported_on TEXT NOT NULL,
 source_url TEXT NOT NULL,
 inputs TEXT NOT NULL CHECK(json_valid(inputs)),
 PRIMARY KEY(ticker,period_end,basis,model)
);
