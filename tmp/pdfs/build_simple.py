from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import black
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
pdfmetrics.registerFont(TTFont('Arial','/System/Library/Fonts/Supplemental/Arial.ttf'))
pdfmetrics.registerFont(TTFont('Arial-Bold','/System/Library/Fonts/Supplemental/Arial Bold.ttf'))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='Arial-Bold')
p='output/pdf/cloud_fundamentals_completed_assignment.pdf'
c=canvas.Canvas(p,pagesize=(612,792));c.setTitle('Workshop 3');c.setAuthor('')
s=ParagraphStyle('body',fontName='Arial',fontSize=11,leading=15,textColor=black)
y=0

def text(t,gap=9):
 global y
 a=Paragraph(t,s);_,h=a.wrap(504,700);a.drawOn(c,54,y-h);y-=h+gap

def heading(t):
 global y
 y-=4
 a=Paragraph(t,ParagraphStyle('h',parent=s,fontName='Arial-Bold',fontSize=12,leading=16));_,h=a.wrap(504,80);a.drawOn(c,54,y-h);y-=h+7

def page(n):
 global y
 c.setFillColor(black);c.setStrokeColor(black)
 if n == 1:
  c.setFont('Arial-Bold',18);c.drawString(54,739,'Workshop 3')
  c.setFont('Arial',11);c.drawString(54,718,'Topic: Autonomous-drone fleet management')
  y=688
 else:
  y=742

def box(x,b,w,h,title,sub):
 c.setLineWidth(1);c.rect(x,b,w,h,fill=0,stroke=1)
 c.setFont('Arial-Bold',11);c.drawCentredString(x+w/2,b+h-19,title)
 c.setFont('Arial',10);c.drawCentredString(x+w/2,b+14,sub)

def arrow(x,y1,y2):
 c.line(x,y1,x,y2);c.line(x,y2,x-4,y2+6);c.line(x,y2,x+4,y2+6)

page(1)
heading('1. Architecture diagram')
text('The drones send their location and battery level to the cloud. An operator uses a dashboard to check the fleet and send new missions.')
box(163,551,286,55,'Drones','Fly, avoid obstacles, and collect data')
arrow(306,551,511)
c.setFont('Arial',9);c.drawString(316,529,'Internet connection')
box(163,456,286,55,'Cloud application','Receive data and manage missions')
c.line(306,456,306,436)
box(54,361,225,55,'Cloud database','Save location and battery data')
box(333,361,225,55,'Operator dashboard','Show status and request missions')
# Connect the application to both services.
c.line(166.5,436,445.5,436)
arrow(166.5,436,416)
arrow(445.5,436,416)
y=343
text('Data moves from the drones to the cloud and then to the database and dashboard. Mission requests travel back from the dashboard through the cloud to the drones.',gap=12)
heading('2. Brief justification')
text('Flight control stays on each drone because it needs a quick response. A drone should be able to avoid an obstacle even when its Internet connection is lost.')
text('The cloud is useful for viewing many drones in one place and storing their data. A managed cloud application and database reduce the amount of hardware and software the team has to maintain.')
text('If the fleet grows, more cloud resources can be added. This follows the lecture ideas of local processing, managed services, and scalability.')
assert y>55,y
c.showPage()
page(2)
heading('3. Failure analysis for two components')
text('<b>Internet connection:</b> If a drone loses its connection, the dashboard will stop receiving updates. The drone should keep its flight control running locally and follow a safe plan, such as returning to its starting point when it is safe to do so. It can save data locally and upload it after reconnecting.')
text('<b>Cloud application:</b> If the application stops working, operators cannot see live updates or send new missions. A second copy of the application in another availability zone can help keep the service running. An availability zone is a separate location within a cloud region. Drone flight control still runs locally.')
heading('4. Rough cost and latency discussion')
text('<b>Cost:</b> For a small example, assume 10 drones each send 1 MB of data per day. This produces about 300 MB in a 30-day month. The main costs are running the cloud application, storing data, and transferring data. A rough planning budget could be $20-$50 per month for this small setup, but this is only an example, not a provider quote. Backup resources would increase the cost.')
text('Sending location and battery data should cost less than sending continuous video. Keeping only useful data and deleting old records can help reduce storage costs.')
text('<b>Latency:</b> Latency means the time it takes for data to travel and be processed. A dashboard update within about 1-2 seconds would be a reasonable goal for this example. It is not a guarantee because the Internet can be slow. Fast actions, such as avoiding obstacles, must happen on the drone.')
heading('5. Three security controls')
text('<b>1. Secure login:</b> Require strong passwords and multifactor authentication for operators.',gap=7)
text('<b>2. Limited permissions:</b> Let each drone send only its own data. Only approved operators should be able to send missions.',gap=7)
text('<b>3. Encryption:</b> Encrypt data while it travels over the Internet and while it is stored in the cloud.')
assert y>55,y
c.save()
print(p)
