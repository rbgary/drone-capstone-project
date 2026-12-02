from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable, Table, TableStyle, KeepTogether
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib import colors
for name,file in [('Arial','Arial.ttf'),('Arial-Bold','Arial Bold.ttf'),('Arial-Italic','Arial Italic.ttf')]:
 pdfmetrics.registerFont(TTFont(name,'/System/Library/Fonts/Supplemental/'+file))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='Arial-Bold',italic='Arial-Italic',boldItalic='Arial-Bold')
ink=colors.HexColor('#183246')
styles={
 'name':ParagraphStyle('name',fontName='Arial-Bold',fontSize=22,leading=26,textColor=ink),
 'contact':ParagraphStyle('contact',fontName='Arial',fontSize=9.5,leading=14),
 'section':ParagraphStyle('section',fontName='Arial-Bold',fontSize=10.8,leading=14,textColor=ink,spaceBefore=10,spaceAfter=3),
 'body':ParagraphStyle('body',fontName='Arial',fontSize=10,leading=12.7),
 'entry':ParagraphStyle('entry',fontName='Arial-Bold',fontSize=10.3,leading=13),
 'date':ParagraphStyle('date',fontName='Arial',fontSize=9.5,leading=13,alignment=2),
 'sub':ParagraphStyle('sub',fontName='Arial-Italic',fontSize=9.4,leading=12,spaceAfter=3),
 'bullet':ParagraphStyle('bullet',fontName='Arial',fontSize=10,leading=12.7,leftIndent=10,firstLineIndent=-8,spaceAfter=3),
}
s=[]
def p(t,k='body'): s.append(Paragraph(t,styles[k]))
def section(t):
 p(t,'section'); s.append(HRFlowable(width='100%',thickness=.6,color=ink,spaceAfter=5))
def entry(t,date):
 table=Table([[Paragraph(t,styles['entry']),Paragraph(date,styles['date'])]],colWidths=[401,127])
 table.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),0),('RIGHTPADDING',(0,0),(-1,-1),0),('TOPPADDING',(0,0),(-1,-1),0),('BOTTOMPADDING',(0,0),(-1,-1),1)]))
 s.append(table)
def bullet(t): p('&#8226; '+t,'bullet')
p('YORDANOS TESSEMA','name')
p('<link href="mailto:shawelllyordi@gmail.com">shawelllyordi@gmail.com</link> | <link href="https://linkedin.com/in/yordanos-tessema/">linkedin.com/in/yordanos-tessema</link> | <link href="https://github.com/ystessema">github.com/ystessema</link>','contact')
section('EDUCATION')
entry('Virginia Tech | M.Eng., Computer Science','Expected Dec 2026')
p('Concentration: Data Analytics &amp; Artificial Intelligence')
s.append(Spacer(1,4))
entry('Howard University | B.S., Computer Science','May 2025')
p('GPA: 3.72 | NSBE, ColorStack, Society of Women Engineers')
section('TECHNICAL SKILLS')
p('<b>Languages:</b> Python, TypeScript, JavaScript, Java, C++, C, SQL, Swift')
p('<b>Applications &amp; Data:</b> React, Next.js, FastAPI, Node.js, Pandas, NumPy, BERTopic')
p('<b>Cloud &amp; Storage:</b> AWS, GCP, Supabase, PostgreSQL, MongoDB, MySQL, Firebase')
p('<b>Tools:</b> Git, Docker, GitHub Actions, Jenkins, Kafka, Maven')
section('SELECTED PROJECTS')
entry('DroneDeck | Graduate Capstone','Ongoing')
p('Drone inspection and data platform | Python, FastAPI, TypeScript, React, Supabase','sub')
bullet('Contributing to an end-to-end inspection platform connecting a Python drone agent, desktop controls, and a Next.js dashboard for telemetry, flight playback, and inspection results.')
bullet('Integrating 10 Hz sensor data through HTTP/WebSocket APIs, local CSV recording, and resumable cloud synchronization to retain records when connectivity is interrupted.')
bullet('Connecting data-quality checks, image enhancement, and sensor anomaly classification to interpretable findings; collaborating across hardware and software to support operator workflows.')
s.append(Spacer(1,4))
entry('The Yard Bridge | Full-Stack Engineer','Apr 2025')
p('MorganHacks 2025 | Swift, SwiftUI, Firebase Authentication, Firestore','sub')
bullet('Built a cross-HBCU mentorship app with authentication, user profiles, real-time chat, and a custom mentor-mentee matching algorithm.')
bullet('Integrated scheduling, an opportunity board, and push notifications using Firebase services, EventKit, and MessageKit.')
s.append(Spacer(1,4))
entry('Bison Madness | Full-Stack Engineer','Jan - Apr 2025')
bullet('Built a Godot game with procedural maps, enemy state machines, and pathfinding; used modular, event-driven systems for companions, bosses, and narrative progression.')
section('EXPERIENCE')
entry('Howard University | Teaching Assistant','Sep - Dec 2024')
p('Computer Science II (Python)','sub')
bullet('Supported over 100 students through grading, actionable feedback, and Python labs covering debugging, coding best practices, and solution optimization.')
bullet('Explained programming concepts and tailored guidance to students with varying technical experience.')
s.append(Spacer(1,4))
entry('Howard University | Undergraduate Researcher','Aug - Dec 2023')
p('NLP Research Group | Python, Pandas, NumPy, BERTopic, Matplotlib','sub')
bullet('Curated and sanitized Reddit data with Python and the Reddit API for research with Dr. Anietie Andy on therapist-client interactions and anxiety-related themes.')
bullet('Applied NLP and topic modeling to identify patterns; communicated findings through research reports, visualizations, and presentations.')
out='output/pdf/Yordanos_Tessema_CrossCountry_Resume_Final.pdf'
SimpleDocTemplate(out,pagesize=(612,792),leftMargin=42,rightMargin=42,topMargin=30,bottomMargin=30,title='Yordanos Tessema - Resume',author='Yordanos Tessema').build(s)
from pypdf import PdfReader
r=PdfReader(out)
print('Pages:',len(r.pages))
print('Links:',len(r.pages[0].get('/Annots',[])))
assert len(r.pages)==1
