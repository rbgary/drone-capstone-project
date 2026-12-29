This file was created on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026).

FAULT MODEL DEMO — a learned model on SYNTHETIC data
====================================================
Run (repo root):   pip install -r ml/fault-demo/requirements.txt
                   python ml/fault-demo/fault_demo.py
Writes:            output/report.png, output/synthetic_flights.csv

THE DATA IS MADE UP. No labelled fault flights exist, so 3000 are generated. A flight is
"faulty" because the generator planted a fault in it. The scores therefore show that the
METHOD works; they say nothing about how it would do on the real machine.

WHY THE ML MODEL "BEATS" THE RULES HERE — read before presenting
  The generator calls a flight faulty if ANY source had a planted fault, even a mild one
  (a gauge at 300 kPa). The product's rules call a single warning "suspect", not "fault",
  and a missing reading "insufficient data". So the rules are scored against a
  label they were never written to match, and the model is trained on exactly that label.
  The honest reading of the chart: the learned model reproduces the generator's labelling
  well, including through missing readings. It does not show ML is better than the rules.

WHAT THE MODEL IS
  A histogram gradient-boosted decision-tree classifier (scikit-learn), 5 inputs per flight
  (temperature departure, pressure departure, pressure gauge, system status gauge, red
  lights), missing values handled natively. Trained on 70%, scored on the held-out 30% and by
  5-fold cross-validation. The rules baseline is dronedeck/pipeline/health.py, imported.

WHAT WOULD MAKE IT REAL
  Labelled flights of the real machine (docs/features/pipeline/health.md):
  about 30-50+ per class, faults planted deliberately, a held-out set chosen by day, labels
  written before looking at any output. Then change the script to read those flights instead
  of generating them (it has no option for this yet), and compare against the rules on the
  same flights.

IN THE PRODUCT, 2026-12-02 (the owner's call): `python ml/fault-demo/fault_demo.py --export`
writes the trained model to backend/agent/dronedeck/pipeline/models/ (the file and its
MODELS.json entry). The agent runs it with numpy alone, beside the rules, when a flight's
data and photos are all up, and stores its answer in flight_health's ml_* columns, labelled
'synthetic'. It never replaces the rules' verdict. See docs/features/pipeline/health.md,
"The learned model". The demo's chart and CSV (output/) are still not for the database.
