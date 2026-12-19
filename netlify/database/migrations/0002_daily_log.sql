-- One row per day. A missing row or a NULL column means "not logged".
CREATE TABLE daily_logs (
  day DATE PRIMARY KEY,
  flow TEXT CHECK (flow IN ('none', 'spotting', 'light', 'medium', 'heavy')),
  had_sex BOOLEAN,
  mood TEXT CHECK (mood IN ('low', 'okay', 'good')),
  energy TEXT CHECK (energy IN ('low', 'okay', 'good')),
  symptoms TEXT[],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
