from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

d=Document()
s=d.sections[0]
s.page_width=Inches(8.5); s.page_height=Inches(11)
s.top_margin=s.bottom_margin=Inches(.65)
s.left_margin=s.right_margin=Inches(.8)
for name,size in [('Normal',10.5),('Title',25),('Subtitle',12),('Heading 1',17),('Heading 2',12)]:
    st=d.styles[name]; st.font.name='Calibri'; st.font.size=Pt(size); st.font.color.rgb=RGBColor(0,0,0)
    st.paragraph_format.space_after=Pt(7)
d.styles['Normal'].paragraph_format.line_spacing=1.08
for st in d.styles:
    for border in list(st.element.iter(qn('w:pBdr'))):
        border.getparent().remove(border)
def p(t): d.add_paragraph(t)
def h(t): d.add_heading(t,2)
def page(t): d.add_page_break(); d.add_heading(t,1)
def link(label,url):
    pa=d.add_paragraph(); r=pa.part.relate_to(url,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',is_external=True)
    a=OxmlElement('w:hyperlink'); a.set(qn('r:id'),r)
    run=OxmlElement('w:r'); text=OxmlElement('w:t'); text.text=label; run.append(text); a.append(run); pa._p.append(a)

d.add_paragraph('CropWatcher Sprint 2 Progress Report','Title')
d.add_paragraph('12 to 25 October 2026','Subtitle')
p('Prepared 25 October 2026')
d.add_heading('Project progress',1)
p('During Sprint 2, hardware troubleshooting redirected much of our planned development time toward recovering reliable positioning, flight and camera operation. We tested replacement power accessories for the second Lighthouse station, rebuilt base-station setup through cfclient, and demonstrated manual directional flight. We also expanded image collection and recorded a ground-temperature test that triggered a dashboard warning. Camera reliability remained unresolved after two AI decks proved broken or unreliable. These challenges delayed autonomous-flight refinement, consistent inspection-point capture and the operating guide. [11]')
p('The Sprint 1 report established the applications, manual control, recording, camera connection, positioning investigations, mission-planning interfaces and processing framework. This report focuses on subsequent changes. Work completed on 9–11 October, after that report’s technical cutoff of 8 October, is recorded separately as a late Sprint 1 update rather than counted as Sprint 2 delivery. The repository schedule defines Sprint 2 as 12–25 October. [5]')
h('Sprint objective')
p('The planned objective was to capture images and readings at inspection points, process recorded flights through one pipeline, flag sensor anomalies with reasons, refine return-to-base landing and prepare setup guidance. The backlog shows that hardware recovery became a prerequisite for several of these tasks. It records completed lab investigations alongside stalled flight-dependent work, while the shared repository records the setup fix and the rollback of experimental capture changes. [1–5,11]')
h('Status at the end of the sprint')
p('Completed lab and team work: troubleshooting with Matthew from the previous team, testing a replacement outlet adapter and cable, rebuilding the Lighthouse setup, manual cfclient flights, collecting test-machine images and documenting project decisions. The backlog also records session-image ZIP downloads on the lab site, two-base-station visualisation, a ground-temperature warning and image-enhancement experiments. These lab results extend beyond the shared repository record. [11]')
p('Delivered to the shared main branch: replacement AI-deck recognition and selective firmware reinstallation. The Capture page and playback-filter changes were subsequently reverted from main pending lab validation. The backlog reports that a live feed and Manual Capture worked in the lab before deck reliability failed, so successful lab capture and absence from the shared release describe different states of the work. [1–4,11]')
p('Stalled or deferred: consistent capture at every inspection point; return-to-base refinement; and detailed hardware and flight instructions. Return-to-base and documentation move to Sprint 3. Safely testing a heated box detectable by the drone moves to Sprint 4 as a stretch goal, with Dr. Boker’s approval recorded in the backlog. The successful ground-temperature test does not complete that in-flight requirement. [11]')

page('Delivered setup improvements')
h('Recognising a replacement AI deck')
p('Previously, the installation marker was stored on the drone without identifying the AI deck it described. Replacing the deck on an already configured aircraft could therefore leave Set up reporting that camera and Wi-Fi software were installed, even though the replacement hardware had never received them. This extended the earlier setup work by making installation state specific to the attached hardware. [1]')
p('We added a persistent deck identity to drone_wifi version 3. The agent reads the AI deck’s factory serial from its 1-wire memory and stores a 32-bit digest as cwsetup.deckid alongside the installed bundle marker. When the fitted deck differs from the recorded deck, Set up lists both Camera and Camera Wi-Fi as requiring installation and explains why. The record lives on the drone so another laptop can read the same setup state. [1]')
p('The identity is recorded after the required power cycle and verification, using the deck that actually started the camera. An older version 2 installation has no recorded identity, so its first version 3 setup intentionally installs the deck software again. If the serial cannot be read, the existing bundle marker remains the fallback, avoiding an endless reinstallation cycle. [1]')
h('Reinstalling selected components')
p('Set up now offers a Reinstall selection for each installed component. Operators can rewrite a component even when the existing marker says it is installed. Camera and Camera Wi-Fi remain paired because they are verified and recorded as one bundle. A check that finds everything installed leaves the step open, making the reinstall controls accessible. [1]')
p('The installation API accepts the requested components and rejects unknown names with a readable reason. Reinstallation retains the existing component order and low-battery refusal. Selecting a camera component does not require rewriting every other part of the aircraft. This also provides a recovery path when the same deck has been reflashed elsewhere, a change that its unchanged factory serial cannot reveal. [1]')
h('Firmware and verification')
p('The bundled main firmware was rebuilt from Crazyflie firmware 2025.12.1 with drone_wifi version 3, and its manifest checksum was updated. Pull request 112 merged on 15 October and reports a passing firmware wire test, ruff, mypy and 1,496 agent tests. It also reports passing desktop build and test commands, with setup layouts checked at 720 and 1280 pixels in light and dark themes. These are recorded PR results, not new test runs for this report. [1]')
p('Hardware verification remains open. The next lab check must confirm replacement-deck detection, ordered installation, the power-cycle verification, persistent identity storage and recognition from another laptop. The initial version 2 to version 3 upgrade should be expected to reinstall the deck once. [1]')

page('Experimental capture and playback work')
h('Manual and automatic image capture')
p('The experimental Capture page brings session controls, the live camera, a Capture button and the session’s manually captured images into one place. Manual captures are labelled and queued for upload. An Auto-capture switch allows automatic selection to be disabled while the camera remains live. The Sprint 2 backlog subsequently reports a working Wi-Fi feed and real frames saved through Manual Capture in the lab, followed by AI-deck failures. This establishes an initial lab result, while stable operation remains unresolved. [3,11]')
p('The proposed selection policy compares each frame with the last captured frame, with automatic captures limited to two per second. It also retains initial similar frames, frames during inspection-point holds and occasional frames from a still scene. Every received frame remains on disk. The change threshold of 2.0 grayscale levels was derived from 11 recorded lab sessions: still scenes were about 0.35, with the highest still session reaching 1.7, while movement scored approximately 2–50. These measurements support a selection heuristic; they do not validate defect recognition. [3]')
h('Camera continuity and throughput measurements')
p('The experimental interface shares one camera feed across the application window so changing pages does not drop it. It identifies a stalled feed and displays incoming frame rate, image size and the longest gap. Additional diagnostics read capture, encoding and sending timings from the GAP8 console, helping separate camera-side delays from network or application delays. [3]')
p('The withdrawn PR contains firmware experiments to disable ESP32 modem sleep, enable TCP_NODELAY and build the GAP8 streamer in JPEG mode; at that PR’s review point these images were not flashed or bundled. The later backlog reports that custom AI-deck firmware was installed and streamed real images, while JPEG compression was built and then reverted. The record does not establish a sustained throughput improvement: the deck later stopped responding. [3,11]')
h('Remembering playback filters')
p('A separate change preserves the selected operator and flight mode while navigating between desktop pages. The values live in memory and reset when the application closes. It also keeps the selected person available when the current list contains none of their flights. This addresses repeated filter resets caused by page unmounting. [2]')
h('Why these changes are not delivered features')
p('Pull requests 113 and 114 were initially merged, then reverted by pull request 115 so experimental work could be proven in the private lab environment first. The rollback restored main to its earlier state. The backlog supplies additional lab evidence, including successful manual captures, but also records subsequent broken or unreliable decks. Those results support continued development without establishing a stable shared camera release. [4,11]')
p('The capture PR reports 1,537 passing agent tests, 14 passing Rust tests, a passing desktop build and layout checks at five widths in both themes. The filter PR reports a passing desktop build. Those results describe the withdrawn feature versions; they do not change their final status on main. [2–4]')

page('Updates beyond the earlier report')
p('The following work landed on 9–11 October. It closes gaps in the previous report, whose technical coverage ended on 8 October, and establishes the starting point inherited by Sprint 2.')
h('Mission controller and verification integration')
p('Pull request 104 brought the lab implementation to main and incorporated Hannah’s mission-controller PR, Yordanos’s simulator and reporting PR, and Kevin’s enhancement evaluation. One controller implementation was retained. Two improvements from Yordanos’s work were adopted into the report: planned leg time based on mission speed and an explanation of why a flight stopped. The integration reports 1,438 passing agent tests plus passing web and desktop checks; hardware tests were not run. [6]')
p('This supersedes the earlier report’s description of the shared controller body as unfinished. It establishes software integration and simulation coverage, while physical mission repeatability and measured flight constants remain open. A known difference between the timeout and report calculations for climbing legs was documented for follow-up. [6]')
h('Processing stages and results')
p('The pipeline advanced from stubs to implemented sensor cleaning, image enhancement, sensor anomaly classification and interpretation. Processing now considers a whole flight so unusual events can span transit and inspection-point holds. Cleaning flags unreliable measurements without changing the original readings. Enhancement creates labelled contrast-adjusted copies while preserving original frames. Sensor classification identifies sustained departures from expected temperature and pressure behavior. [6,7]')
p('Additional work processes session readings, reports per-point results as holds finish, uploads findings and exposes results on the website. A calibration command was added. Sprint 2 later supplied a successful ground-temperature test, but controlled heated-box trials during flight remain deferred. Image scene-change analysis supports sensor findings; an equipment-defect image classifier remains unavailable in the shared baseline. Kevin’s earlier upscaling evaluation retained CLAHE; the Sprint 2 backlog separately marks colorisation and a Real-ESRGAN replacement task Done, without establishing that they are integrated into main. [6,7,11]')
h('Recorded flight playback and automated checks')
p('Pull requests 108, 109 and 111 added recorded-flight playback, cloud-backed access and a dedicated desktop sidebar page. Operators can replay a flight on a two-dimensional or three-dimensional room map with its planned route, measured path, events and readings. Local files are preferred; Supabase provides other available flights. This is playback of recorded evidence and is distinct from the mission simulator. [8]')
p('Pull request 110 connected temperature and pressure chart clicks to the camera frame from that time. Pull request 107 added agent linting, type checks and tests to GitHub Actions, including named mission-simulator scenarios. Together, these additions make flight investigation easier and place software regression checks in the PR workflow. [9,10]')

page('Lab progress and experimental results')
h('Recovering the two base stations and manual flight')
p('Hannah and Yordanos ran drone-cage test flights before, during and after a meeting with Matthew from the previous team. They prepared questions and used his observations to investigate the current setup. Yordanos ordered and tested a replacement outlet adapter for the second Lighthouse station, and Hannah ordered and tested a replacement cable. The backlog marks both investigations Done, but does not isolate either accessory as the sole cause of the problem. [11, Sprint 2 rows 20–23]')
p('The team then rebuilt the base-station configuration from scratch through cfclient, addressing reception, calibration and geometry. Both owners’ setup tasks are marked Done against the acceptance criterion of green statuses for both stations. Hannah and Yordanos also completed manual cfclient flight checks for up, down, left, right, forward and backward commands. These results show progress in the underlying hardware and manual-control path; they do not demonstrate completion of the autonomous DroneDeck workflow. [11, Sprint 2 rows 24–27]')
h('Image collection and access')
p('Hannah completed the task to collect at least 50 improved test-machine images across gauge positions, warning-light states and viewing angles. Kevin’s colorisation and Real-ESRGAN tasks are also marked Done. These are recorded team deliverables, while classification accuracy, colour fidelity and integration of the enhancement changes into the shared application are not established by the status labels alone. [11, Sprint 2 rows 28–30]')
p('Samuel reports that the lab website now lists a session’s captured frames and downloads them together as a ZIP file. He also reports software that measures both base stations, draws them on the room map and shows the drone’s live position and movement directions in Manual mode. These lab features should be distinguished from the public branch’s earlier playback and setup capabilities. [11, Sprint 2 rows 31 and 33]')
h('A real ground-temperature anomaly')
p('In a ground session on 24 October, Samuel raised the temperature around the drone during the final minute. The backlog records a peak departure of 2.1 °C above the normal trend, an average departure of 1.6 °C and a duration of 64 seconds. The dashboard displayed a Warning, “Warmer than expected on the ground”, with the readings, timing and magnitude. This provides reported experimental evidence that the system flagged a real sensor change. [11, Sprint 2 row 32]')
p('That result has a narrower scope than the deferred hand-warmer task. It does not show a drone in flight distinguishing a heated test box from an unheated one at an inspection point. The ground result is useful progress toward that experiment, while safe, detectable in-flight heating remains a stretch goal. [11, Sprint 2 rows 4–5 and 32]')

page('Challenges and changes to the plan')
h('Flight problems blocked dependent tasks')
p('General hardware problems disrupted flight during Sprint 2. The backlog states that return-to-base behavior had worked to some extent in Sprint 1, but the team could not refine its landing accuracy during this sprint. Hannah’s task therefore moved to Sprint 3; the acceptance target remains landing within 20 cm of takeoff. Detailed hardware, setup and preflight instructions were also stalled because the team could not yet document a dependable flight procedure. [11, Sprint 2 rows 12 and 16–17]')
p('By the end of Sprint 2, the team believed the general flight hardware issues had been resolved, supported by the completed station setup and manual-flight checks. Autonomous validation still remained. The Sprint 3 backlog calls for two-station geometry and guard updates, correct handling of the below-5-cm positional stability check, smoother takeoff and landing, and testing application changes on the drone. Recovery through cfclient therefore needs to be carried into the application’s mission workflow. [11, Sprint 3 rows 17–22 and 28–29]')
h('AI deck reliability remained a separate problem')
p('Samuel installed custom firmware and obtained a Wi-Fi camera feed; Manual Capture saved real frames. After further feed work and a reverted JPEG experiment, the deck stopped responding. He tested two AI decks and reported that one was broken and the other unreliable. His conclusion was that a replacement deck was needed. This is the team’s recorded diagnosis; the workbook does not establish a single component-level failure mechanism. [11, Sprint 2 row 34]')
p('Although the firmware task is marked Done, its notes do not establish a stable working camera at sprint end. A good replacement deck and a verified reinstall remain prerequisites for dependable capture. Kevin’s inspection-point capture task is still Stalled against the requirement of at least 10 frames and five seconds of readings per point. A successful manual capture does not meet that repeated mission-level requirement. [11, Sprint 2 rows 6 and 34; Sprint 3 row 25]')
h('Safe temperature testing changed scope')
p('Our experiments and Matthew’s advice showed that safely creating an elevated temperature detectable by the drone was a significant challenge. The team recorded Dr. Boker’s approval to move the heated-box test to Sprint 4 and relabel it a stretch goal. This was a change in scope and timing, rather than a completed requirement. The later ground warning demonstrates a useful intermediate result without removing that constraint. [11, Sprint 2 rows 4–5 and 32; Sheet4 row 16]')
h('Priorities for Sprint 3')
p('The immediate priorities are to fit and verify a reliable AI deck; complete two-base-station integration and stable flight in DroneDeck; resume return-to-base refinement; and write setup and flight instructions against the verified procedure. Planned thermal work also includes investigating CPU and thrust heat biases and testing the inherited ThermalEngine without the flight portion. Repeated capture, upload and review checks should follow once the hardware path is dependable. [11, Sprint 3 rows 17–29]')

page('Evidence and status references')
p('The sprint backlog records lab activities, task status, owner reports and changes to the plan. GitHub references identify the shared implementation and the final status of merged or reverted changes. A lab task marked Done does not by itself establish release integration or completion of a separate acceptance test. Test totals in this report are the historical results reported in the corresponding pull requests.')
p('[11] Sprint Backlogs.xlsx, Sprint 2, B4:H34; Sprint 3, B17:H29; Sheet4, B16:H16. Key evidence: the delayed thermal test in H4:H5; flight and documentation delays in H12 and H16:H17; lab recovery work in B20:G28; and lab website, temperature, positioning and AI-deck notes in B31:H34. The workbook uses Sheet4 for the Sprint 4 backlog.')
refs=[
('[1] PR 112  Replacement AI deck detection and reinstallation','https://github.com/samsmoak/drone-capstone/pull/112'),
('[2] PR 113  Playback filter persistence  subsequently reverted','https://github.com/samsmoak/drone-capstone/pull/113'),
('[3] PR 114  Camera capture and diagnostics  subsequently reverted','https://github.com/samsmoak/drone-capstone/pull/114'),
('[4] PR 115  Revert experimental capture and playback changes','https://github.com/samsmoak/drone-capstone/pull/115'),
('[5] Project schedule  Sprint 2 dates and objectives','https://github.com/samsmoak/drone-capstone/blob/228ef3c72cc87f5901026474f8ba7306c965cd72/web/lib/site-content.ts'),
('[6] PR 104  Mission and pipeline integration','https://github.com/samsmoak/drone-capstone/pull/104'),
('[7] Pipeline implementation and remaining calibration work','https://github.com/samsmoak/drone-capstone/blob/228ef3c72cc87f5901026474f8ba7306c965cd72/docs/features/pipeline/data-pipeline.txt'),
('[8] Recorded flight playback  PRs 108 109 and 111','https://github.com/samsmoak/drone-capstone/pull/111'),
('[9] PR 110  Chart readings linked to camera frames','https://github.com/samsmoak/drone-capstone/pull/110'),
('[10] PR 107  Automated agent and simulator checks','https://github.com/samsmoak/drone-capstone/pull/107')]
for label,url in refs: link(label,url)
d.core_properties.title='CropWatcher Sprint 2 Progress Report'
d.core_properties.subject='Sprint 2 progress and late Sprint 1 updates'
d.core_properties.author='CropWatcher Project Team'
d.save('/Users/yordanos/drone-capstone/output/CropWatcher_Sprint_2_Progress_Report.docx')
