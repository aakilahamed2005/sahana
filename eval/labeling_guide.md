# Labelling guide

One row per request in labels.csv. Two members label independently; a third settles disagreements.

- people_count: number stated, blank if not stated
- vulnerable / medical_needs / needs / hazards: semicolon-separated, using the values in backend/pipeline/schema.py
- household_id: same id for reports about the same household (for duplicate tests)
- priority: 1 = life threat now, 2 = vulnerable person at risk, 3 = medical need, 4 = food/water/shelter, 5 = information only
