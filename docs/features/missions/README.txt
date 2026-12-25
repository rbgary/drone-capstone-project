MISSIONS — the index
====================

Autonomous flight: what to fly, how it is flown, and how it is tested.

  floor-plans.txt          WHAT to fly: rooms (geofence, obstacles, coverage),
                           missions (home, inspection points), the agent's
                           validation, saving them on the laptop, the API.
                           backend/agent/dronedeck/mission/plan/
  mission-controller.txt   HOW it is flown: the mission controller, the goal it
                           gives the manual flight system (fly_to), the
                           session's run_mission, and the inspection point
                           stamped on every reading.
                           backend/agent/dronedeck/mission/controller/
  mission-controller-rules.md   The numbered rules (T8, E5 ...) the controller
                           follows, which the code and tests cite.
  mission-lab-tests.md     The real flights still to do, and how to measure the
                           controller's four guessed values.

The desktop page that plans and flies them: ../desktop/auto-control.txt.
What the readings of a mission become: ../pipeline/data-pipeline.txt.
The plan that built all of it: ../../plans/2026-09-28-missions-and-pipeline.txt.
