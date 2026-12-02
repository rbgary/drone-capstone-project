from reportlab.pdfgen import canvas
from reportlab.lib import colors
from reportlab.platypus import Paragraph, Table, TableStyle
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pathlib import Path
pdfmetrics.registerFont(TTFont('Arial','/System/Library/Fonts/Supplemental/Arial.ttf'))
pdfmetrics.registerFont(TTFont('Arial-Bold','/System/Library/Fonts/Supplemental/Arial Bold.ttf'))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='Arial-Bold')
OUT='output/pdf/cloud_fundamentals_completed_assignment.pdf'
c=canvas.Canvas(OUT,pagesize=(612,792)); c.setTitle('Cloud Fundamentals Assignment - Autonomous-Drone Fleet Management'); c.setAuthor('')
navy=colors.HexColor('#16344B'); teal=colors.HexColor('#167D8D'); gray=colors.HexColor('#506170')
style=ParagraphStyle('body',fontName='Arial',fontSize=10.3,leading=14.4,textColor=navy)
small=ParagraphStyle('small',parent=style,fontSize=8.4,leading=11)
y=0

def para(text,size=None,gap=8):
 global y
 s=style if size is None else ParagraphStyle('x',parent=style,fontSize=size,leading=size*1.38)
 p=Paragraph(text,s); w,h=p.wrap(516,700); p.drawOn(c,48,y-h); y-=h+gap

def heading(text):
 global y
 y-=5; p=Paragraph(text,ParagraphStyle('head',parent=style,fontName='Arial-Bold',fontSize=13,leading=17,textColor=teal)); _,h=p.wrap(516,80);p.drawOn(c,48,y-h);y-=h+8

def start(n,title):
 global y
 c.setFillColor(teal);c.rect(48,749,34,4,fill=1,stroke=0)
 c.setFillColor(gray);c.setFont('Arial',8);c.drawString(92,748,'CS5936 / ECE5904  |  CLOUD FUNDAMENTALS')
 c.setFillColor(navy);c.setFont('Arial-Bold',20);c.drawString(48,713,title)
 c.setStrokeColor(colors.HexColor('#D9E2E8'));c.line(48,43,564,43)
 c.setFont('Arial',8);c.setFillColor(gray);c.drawString(48,29,'Autonomous-drone fleet management');c.drawRightString(564,29,str(n))
 y=688

def box(x,y,w,h,title,desc):
 c.setFillColor(colors.HexColor('#F0F5F8'));c.setStrokeColor(colors.HexColor('#ABC0CE'));c.roundRect(x,y,w,h,5,fill=1,stroke=1)
 for txt,yy,sz,bold in [(title,y+h-18,9,True),(desc,y+12,8,False)]:
  c.setFont('Arial-Bold' if bold else 'Arial',sz);c.setFillColor(navy);c.drawCentredString(x+w/2,yy,txt)

def arrow(x1,y1,x2,y2,label=None):
 import math
 c.setStrokeColor(teal);c.setLineWidth(1.2);c.line(x1,y1,x2,y2)
 a=math.atan2(y2-y1,x2-x1)
 for off in [-.45,.45]: c.line(x2,y2,x2-6*math.cos(a+off),y2-6*math.sin(a+off))
 if label:
  c.setFont('Arial',7.7);c.setFillColor(gray);c.drawCentredString((x1+x2)/2+25,(y1+y2)/2+3,label)

start(1,'Autonomous-drone fleet management')
para('<b>Design scope.</b> A campus fleet sends telemetry to a public cloud for monitoring and mission coordination. Flight stabilization, obstacle avoidance, geofencing, and emergency response remain on each drone. [1]')
para('<b>Assumptions.</b> 100 drones, each active 8 hours/day, sending one 1 KB telemetry event/second. Retain telemetry for 30 days. Upload selected incident clips only. These are design assumptions, not values supplied by the assignment.',gap=5)
heading('1. Architecture diagram')
# Diagram top 562, bottom 280
box(48,501,218,54,'DRONES / LOCAL EDGE','Flight control + filtering + durable buffer')
box(356,501,208,54,'OPERATOR DASHBOARD','Fleet status and mission requests')
arrow(157,501,157,433,'telemetry / TLS')
arrow(460,501,460,433,'HTTPS')
c.setStrokeColor(colors.HexColor('#ABC0CE'));c.setDash(3,3);c.roundRect(48,193,516,270,7,fill=0,stroke=1);c.setDash()
c.setFillColor(gray);c.setFont('Arial',8);c.drawCentredString(307,374,'PUBLIC CLOUD');c.drawCentredString(307,363,'One region / two zones')
box(66,386,182,47,'MANAGED INGEST + STREAM','Durable events, keyed by drone ID')
box(348,386,198,47,'LOAD BALANCER + API','Stateless replicas across both zones')
arrow(157,386,157,347)
box(66,299,182,48,'TELEMETRY WORKERS','Replicas in both zones, autoscaling')
box(348,299,198,48,'MANAGED RELATIONAL DB','Mission state + latest telemetry')
arrow(248,323,348,323,'state')
arrow(447,386,447,347)
arrow(348,406,248,406,'missions')
# command channel from stream up and back to drone
arrow(227,433,227,501)
c.setFont('Arial',7.4);c.setFillColor(gray);c.drawString(232,472,'versioned commands')
box(66,202,182,44,'OBJECT STORAGE','30-day archive + incident clips')
arrow(157,299,157,246)
c.setFont('Arial',8);c.setFillColor(gray);c.drawString(280,224,'Cloud commands are high-level missions.')
c.drawString(280,211,'The onboard controller validates execution.')
y=187
heading('2. Brief justification')
para('This edge-plus-public-cloud design keeps safety responses independent of Internet delay. Managed messaging and databases (PaaS) reduce infrastructure maintenance. Containers provide a consistent runtime for the API and telemetry workers. Two-zone replicas tolerate a single instance or zone failure. [1, 2]',size=10)
para('The stream decouples incoming telemetry from processing and supports replay. A relational database gives mission changes transactional consistency. Object storage suits logs and video. Stateless services scale horizontally, while durable state stays in managed storage. [3]',size=10)
assert y>49,y
c.showPage()
start(2,'Failure analysis and recovery')
heading('3. Failure analysis for two components')
heading('Component A: drone-to-cloud network link')
para('<b>Failure and impact.</b> Cellular/Wi-Fi loss partitions a drone from the cloud. Its dashboard location becomes stale, and new missions cannot be delivered. A cloud acknowledgment must never be required for immediate flight safety.')
para('<b>Detection.</b> Heartbeats carry timestamps and sequence numbers. After 5 seconds without a heartbeat, the dashboard marks the drone disconnected and displays the last update time. This timeout is an assumed monitoring threshold, not a safety deadline.')
para('<b>Response.</b> The drone follows its prevalidated local contingency policy, such as returning to a designated landing site when conditions permit. It buffers telemetry on local durable storage. A 64 MB buffer holds about 17.8 hours at 1 KB/second before storage overhead. On overflow, preserve critical events and discard the oldest routine records.')
para('<b>Recovery and correctness.</b> Reconnect with bounded exponential backoff and replay buffered events. Deduplicate using drone ID plus sequence number. Mission commands include an ID, version, and expiry time. The drone rejects expired or older commands and records accepted IDs so a retry cannot execute a mission twice.')
para('<b>Residual limitation.</b> Local flight can continue during a partition, but live fleet visibility and remote mission changes are unavailable. Data beyond buffer capacity may be lost. Test this behavior by disconnecting a drone during a simulated mission.')
heading('Component B: mission database primary')
para('<b>Failure and impact.</b> A primary database instance or its availability zone fails. Mission updates and latest-state queries temporarily fail. The ingest stream can continue retaining telemetry while workers delay database writes.')
para('<b>Detection and response.</b> Database health checks trigger promotion of a synchronously replicated standby in the other zone. Clients use connection timeouts and bounded retries. Pause mission changes until a single authoritative primary is available. This favors consistent mission state over write availability during a partition. [4]')
para('<b>Recovery targets.</b> Aim for an RTO (time to restore service) of 2 minutes and an RPO (acceptable data-loss window) of zero for committed mission records during a single-primary failure. These are design targets requiring service selection and failover testing, not guarantees. A 24-hour stream retention window permits telemetry replay after a short database outage.')
para('<b>Residual limitation and test.</b> Replication does not protect against erroneous deletion or regional failure. Keep versioned backups and test restoration. A regional outage leaves drones operating locally until cloud recovery. Inject primary failure and confirm that committed missions survive, only one primary accepts writes, and telemetry catches up without duplicates.')
assert y>49,y
c.showPage()
start(3,'Cost, latency, and security')
heading('4. Rough cost and latency discussion')
para('<b>Volume.</b> 100 × 8 × 3,600 = <b>2.88 million events/day</b>, or 86.4 million/month (30 days). At 1 KB/event, this is 2.88 GB/day and 86.4 GB retained at steady state, using decimal units. Peak throughput is 100 events/second when all drones are active.',size=10)
para('<b>Illustrative monthly budget.</b> The following rates are hypothetical planning inputs, not provider quotes. The lecture discusses cost drivers but supplies no prices. [5]',size=10,gap=5)
rows=[['Cost item','Assumed rate / basis','Monthly'],['Telemetry ingestion','86.4M events × $1/M','$86.40'],['Telemetry object storage','86.4 GB × $0.025/GB-month','$2.16'],['API, workers, load balancer','Two-zone planning allowance','$100.00'],['Managed database','Primary + standby allowance','$150.00'],['Logs and monitoring','Planning allowance','$25.00'],['Total baseline','Before excluded costs','~$364']]
data=[[Paragraph(v,small) for v in row] for row in rows]
t=Table(data,colWidths=[164,270,82]);t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#E5EFF3')),('FONTNAME',(0,0),(-1,0),'Arial-Bold'),('VALIGN',(0,0),(-1,-1),'TOP'),('BOTTOMPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),6),('LINEBELOW',(0,0),(-1,-1),.3,colors.HexColor('#D9E2E8'))]));_,h=t.wrap(516,400);t.drawOn(c,48,y-h);y-=h+9
para('Excluded: drone hardware, cellular service, video, stream retention charges, object requests, backups, taxes, and network transfer. Video can dominate: 2 Mbps × 100 drones × 8 hours/day is about <b>720 GB/day</b>, 250 times the telemetry volume. Filter locally and upload only useful clips. Set storage lifecycle rules, autoscaling caps, and budget alerts. [5]',size=9.5)
para('<b>Latency targets.</b> An assumed local safety-response budget is 20 ms and must be validated on the drone. For dashboard freshness, budget up to 1,000 ms sampling delay + 150 ms network + 100 ms ingest/processing + 150 ms dashboard delivery = <b>1.4 seconds</b>. Aim for p95 freshness below 1.5 seconds under normal connectivity and measure p99 separately. These estimates are not deterministic guarantees. Keep workers warm and co-locate cloud services in one nearby region. [1, 4]',size=9.5)
heading('5. Three security controls')
para('<b>1. Strong identity and least privilege.</b> Give each drone a unique, revocable certificate for mutual TLS and access only to its own telemetry/command channels. Require operator MFA and separate viewer, mission-operator, and administrator roles.',size=9.5,gap=5)
para('<b>2. Private resources and encryption.</b> Keep the database and storage private. Expose only authenticated ingress/API endpoints, restrict network rules, and encrypt data in transit and at rest. Store and rotate secrets in a managed secret store.',size=9.5,gap=5)
para('<b>3. Auditable command authorization.</b> Authorize each mission request on the server, validate command signatures and expiry on the drone, and log mission changes and administrative access to protected audit storage. Alert on repeated rejected commands or unusual access. [6]',size=9.5,gap=5)
para('<b>Lecture references.</b> Cloud Fundamentals: A Systems View, CS5936/ECE5904, Fall 2026. Slide positions in the supplied deck: [1] 13, 22; [2] 9, 14-15; [3] 16-17, 21-22; [4] 18-20; [5] 4-6, 11, 22, 25; [6] 23-25. Workload values, budgets, and recovery targets are proposed assumptions.',size=8,gap=0)
assert y>49,y
c.save()
print(Path(OUT).resolve())
