CREATE TABLE IF NOT EXISTS financial_strength_v2 (
 ticker TEXT NOT NULL,
 period TEXT NOT NULL,
 inputs TEXT NOT NULL CHECK(json_valid(inputs)),
 PRIMARY KEY(ticker,period)
);