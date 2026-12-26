# This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Comments only: a departed team member's name was removed
# from design-rationale notes (dates and reasons kept); no code change.
# This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). PIPELINE_VERSION 5: a finding has its peak and template.

"""The data pipeline: a recorded flight → findings, and a verdict for every
inspection point.

    load ─▶ clean ─▶ classify ─▶ interpret ─▶ save
             (4.2)     (4.6)        (4.6)

    contracts.py   the types and interfaces every stage builds against — THE
                   agreement (docs/features/pipeline/stage-rules.md)
    sources.py     where the readings come from   (a port; LocalFlightSource for
                   a flight, LocalSessionSource for a whole session)
    sinks.py       where a result goes            (a port; LocalResultSink)
    compose.py     which implementation each stage uses — the one line a
                   stage owner changes to plug in
    runner.py      runs each stage once over the whole flight (contract v3)
    stages/        clean (Kevin), classify (Reagan), interpret

Beside the three stages, and not run by them:

    calibrate.py   measures the limits against a known heat source, by hand
    gauge/         reads the gauges and lights in uploaded photos
    health.py      the fault verdict, from the findings and the photos
    faultml.py     the learned model stored beside that verdict (its file is in
                   models/)

Ports and adapters: the core never knows whether a flight came off this
laptop's disk or a cloud bucket. A cloud worker later is a new source and a
new sink, not a rewrite.

NOTHING HERE IMPORTS THE FLIGHT CODE (tests/pipeline holds that line for flight,
session, api and sync): the pipeline must run with no radio, and in a process of
its own beside a flight. Two constants are shared rather than copied: the
cleaner takes its speed limit from safety/flight_guard.py, and sources.py reads
the column names in sync/samples.py when it loads a session.
"""

#: Bumped whenever the shape of a result changes. Recorded in every result.
#: "4" (2026-11-15): no frames, no enhance stage, no image fields on a finding.
#: "5" (2026-12-05): a finding carries its peak and its sentence_template, so an
#: app can say its temperatures in the unit the reader chose.
PIPELINE_VERSION = "5"
