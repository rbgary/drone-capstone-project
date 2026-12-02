from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from xml.sax.saxutils import escape
out='output/pdf/Yordanos_Tessema_CrossCountry_Resume.pdf'
styles={
'name':ParagraphStyle('name',fontName='Helvetica-Bold',fontSize=21,leading=24,alignment=TA_CENTER,textColor=colors.HexColor('#162c40')),
'contact':ParagraphStyle('contact',fontName='Helvetica',fontSize=9,leading=12,alignment=TA_CENTER),
'section':ParagraphStyle('section',fontName='Helvetica-Bold',fontSize=10,leading=13,spaceBefore=10,spaceAfter=4,textColor=colors.HexColor('#162c40')),
'body':ParagraphStyle('body',fontName='Helvetica',fontSize=9.3,leading=12),
'entry':ParagraphStyle('entry',fontName='Helvetica-Bold',fontSize=9.7,leading=13,spaceBefore=4),
'bullet':ParagraphStyle('bullet',fontName='Helvetica',fontSize=9.3,leading=12,leftIndent=10,firstLineIndent=-7,spaceAfter=3),
}
s=[]
def p(t,k='body'): s.append(Paragraph(t,styles[k]))
def section(t):
 p(t,'section'); s.append(HRFlowable(width='100%',thickness=.5,color=colors.HexColor('#a5b1ba'),spaceAfter=3))
def bullet(t): p('&#8226; '+t,'bullet')
p('YORDANOS TESSEMA','name')
p('shawelllyordi@gmail.com | linkedin.com/in/yordanos-tessema/ | github.com/ystessema','contact')
section('EDUCATION')
p('Virginia Tech | Master of Engineering, Computer Science <font name="Helvetica">| Expected Dec 2026</font>','entry')
p('Concentration: Data Analytics &amp; Artificial Intelligence')
p('Howard University | Bachelor of Science, Computer Science <font name="Helvetica">| May 2025</font>','entry')
p('GPA: 3.72 | NSBE, ColorStack, Society of Women Engineers')
section('TECHNICAL SKILLS')
p('<b>Languages:</b> Python, TypeScript, JavaScript, Java, C++, C, SQL, Swift, GDScript')
p('<b>Applications &amp; Data:</b> React, Next.js, FastAPI, Node.js, Streamlit, Pandas, NumPy, BERTopic')
p('<b>Cloud &amp; Databases:</b> AWS, GCP, Supabase, PostgreSQL, MySQL, MongoDB, Firebase, SQLite')
p('<b>Engineering Tools:</b> Git, Docker, GitHub Actions, Jenkins, Kafka, Maven')
section('PROJECTS')
p('DroneDeck | Drone Inspection &amp; Data Platform | Graduate Capstone (Ongoing)','entry')
p('<i>Python, FastAPI, TypeScript, React, Next.js, Tauri, Supabase/PostgreSQL</i>')
bullet('Developing an integrated drone inspection platform connecting a Python flight agent, desktop controls, and a web dashboard for telemetry, recorded flights, and inspection findings.')
bullet('Integrating 10 Hz sensor telemetry through HTTP/WebSocket APIs, local CSV recording, and resumable, idempotent cloud synchronization to preserve flight data during connectivity interruptions.')
bullet('Connecting a staged data pipeline for sensor-quality checks, image enhancement, anomaly classification, and interpretable findings with per-inspection-point results and web visualizations.')
bullet('Working across software and hardware interfaces with a capstone team to translate inspection workflows into mission planning, operator controls, flight playback, and access-controlled data storage.')
p('The Yard Bridge | Full-Stack Engineer | MorganHacks 2025 <font name="Helvetica">| Apr 2025</font>','entry')
p('<i>Swift, SwiftUI, Firebase Authentication, Firestore, Cloud Messaging</i>')
bullet('Built a cross-HBCU mentorship and networking iOS app with secure authentication, user profiles, real-time chat, and a custom mentor-mentee matching algorithm.')
bullet('Integrated event scheduling, an opportunity board, and push notifications using Firebase services, EventKit, and MessageKit.')
p('Bison Madness | Full-Stack Engineer <font name="Helvetica">| Jan - Apr 2025</font>','entry')
bullet('Developed a Godot roguelike using GDScript, procedural map generation, enemy state machines, and pathfinding; implemented modular companion, boss, and narrative systems.')
section('EXPERIENCE')
p('Howard University | Teaching Assistant, Computer Science II (Python) <font name="Helvetica">| Sep - Dec 2024</font>','entry')
bullet('Supported over 100 students through exam grading, actionable feedback, and Python labs focused on debugging, coding best practices, and solution optimization.')
bullet('Explained technical concepts and provided individualized guidance to students with varying levels of programming experience.')
p('Howard University, NLP Research Group | Undergraduate Researcher <font name="Helvetica">| Aug - Dec 2023</font>','entry')
bullet('Curated and sanitized Reddit posts using Python, Pandas, and the Reddit API for research with Dr. Anietie Andy on therapist-client interactions and anxiety-related themes.')
bullet('Applied NLP and topic modeling with BERTopic to analyze patterns; used Matplotlib and research presentations to communicate findings.')
SimpleDocTemplate(out,pagesize=(612,792),rightMargin=40,leftMargin=40,topMargin=30,bottomMargin=28).build(s)
print(out)
