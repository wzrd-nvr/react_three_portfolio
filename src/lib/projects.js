export const projects = [
  {
    slug: "whats-da-moov",
    title: "What's Da Moov",
    description: "Ever been bored on a weekend with no idea what's going on nearby? That's why I built What's Da Moov! It's an app that helps you discover local events tailored just for you. I created a recommendation system that learns what you like and suggests events you'll actually want to attend. The app uses your location to find what's happening around you right now, and I made sure the interface is super easy to use with filters that help you find exactly what you're looking for. It was a fun challenge to build a backend that updates in real-time while keeping everyone's data secure.",
    tech: ["SQL", "Database Design", "HTML", "Python", "Flask"],
    media: { type: "video", src: "/assets/Whats_Da_Moov.mp4", poster: "/assets/Whats_Da_Moov.poster.jpg" },
    links: [{ text: "GitHub", url: "https://github.com/Lactoseandtolerance/What-s-Da-Moov" }]
  },
  {
    slug: "video-surveillance",
    title: "Video Surveillance Technique Enhancement",
    shortTitle: "Video Surveillance",
    description: "This project was my deep dive into computer vision! I wanted to see if I could make surveillance cameras smarter at detecting and tracking objects in real-time. I played around with some really cool techniques like shape context descriptors (which help computers recognize objects from their outlines) and adaptive background mixtures (which help separate moving objects from the background). The most satisfying part was seeing the system successfully track people and objects even when the lighting changed or things got partially hidden. It's like teaching a computer to see the way we do - definitely challenging but incredibly rewarding when it works!",
    tech: ["Python", "OpenCV", "Machine Learning", "Data Processing"],
    media: { type: "video", src: "/assets/Video_Surveillance_Output.mp4", poster: "/assets/Video_Surveillance_Output.poster.jpg" },
    links: [{ text: "GitHub", url: "https://github.com/Lactoseandtolerance/Video-Surveilance-Technique" }]
  },
  {
    slug: "anime-recommender",
    title: "Machine Learning Anime Recommendation Algorithm",
    shortTitle: "Anime Recommender",
    description: "As an anime fan, I got tired of spending hours searching for new shows to watch, so I built my own recommendation system! I created this tool that suggests anime based on what you've already enjoyed. The cool part is that it works in two ways - it can find shows similar to ones you like (content-based filtering) and also recommend shows that people with similar taste enjoyed (collaborative filtering). I had to wrangle some pretty massive datasets, which was a fun challenge. I also built a simple interface with Tkinter so you can just input your favorite shows and get personalized recommendations right away. No more scrolling endlessly through streaming platforms!",
    tech: ["Python", "Pandas", "Scikit-learn", "SQL", "Tkinter", "Collaborative Filtering", "Content-Based Filtering"],
    media: { type: "image", src: "/images/wip.png" },
    links: [{ text: "GitHub", url: "https://github.com/Lactoseandtolerance/Anime-Rec-Systems" }]
  },
  {
    slug: "straight-as-or-straight-time",
    title: "Straight A's or Straight Time",
    description: "Have you ever wondered what really makes a neighborhood 'good'? My team and I were curious about how school quality and crime rates affect housing prices, so we built this tool to help home buyers make smarter decisions. We gathered data from multiple sources like Zillow and crime databases, then created visualizations that show the relationship between these factors. The coolest part was building interactive maps that let you see the 'sweet spots' – neighborhoods with good schools and low crime rates that are still affordable! I even built prediction models that can estimate how home values might change over time. This project was a fun way to apply data science to a real-world problem that affects so many people's biggest life investment.",
    tech: ["Python", "Pandas", "Scikit-learn", "Geospatial Analysis", "Tableau", "Data Visualization", "API Integration"],
    media: { type: "image", src: "/images/wip.png" },
    links: [{ text: "GitHub", url: "https://github.com/yourusername/home-sweet-home" }]
  },
  {
    slug: "academic-success-strategies",
    title: "Academic Success Strategies",
    description: "I've always been fascinated by how some students seem to ace their classes without pulling all-nighters! So I designed this research project to uncover the most effective study methods. I created surveys and collected data from students across different majors, then used Python to analyze what actually works. The findings were eye-opening – things like spaced repetition and teaching concepts to others came out on top, while cramming the night before (surprise!) wasn't so effective. I built some beautiful visualizations in Tableau that made these patterns really clear. The most rewarding part was presenting these insights to an academic panel and seeing them consider implementing some of these strategies in their teaching approaches!",
    tech: ["Python", "Excel", "Tableau", "PowerPoint", "Data Analysis", "Survey Design"],
    media: { type: "image", src: "/images/wip.png" },
    links: [{ text: "View Presentation", url: "https://yourdomain.com/academic-strategies-presentation" }]
  },
  {
    slug: "offvibe",
    title: "OffVibe: Audio-Based Music Recommender",
    shortTitle: "OffVibe",
    description: "As a music lover, I was frustrated with how streaming platforms kept recommending the same popular songs. So I built OffVibe to change that! Instead of just looking at what's trending, my system analyzes the actual musical elements of songs – things like tempo, key, energy level, and danceability. I tapped into Spotify's API to grab these audio features and built a recommendation engine that focuses 80% on the music itself and just 20% on user behavior. What I'm most proud of is how this helps independent artists get discovered based on their sound, not just their streaming numbers. It's perfect for DJs looking for mixable tracks or anyone wanting to discover hidden gems that match their taste. The dashboard I created lets you input any song and instantly get recommendations based on its musical DNA!",
    tech: ["Python", "Spotify API", "Machine Learning", "Content-Based Filtering", "Collaborative Filtering", "Web Development"],
    media: { type: "image", src: "/images/wip.png" },
    links: [{ text: "Demo", url: "https://yourdomain.com/offvibe-demo" }, { text: "GitHub", url: "https://github.com/yourusername/offvibe" }]
  },
  {
    slug: "cloudcover",
    title: "cloudcover: Cloud-Based Energy Forecasting",
    shortTitle: "cloudcover",
    description: "Climate change has me thinking a lot about renewable energy, so I developed this cloud-based forecasting system for solar power generation! The problem is pretty interesting – solar energy is great, but it's unpredictable because of weather changes. I built a machine learning model that uses weather data to predict how much power solar plants will generate in the coming hours and days. The system pulls data from NASA and weather APIs, stores everything in AWS, and runs predictions automatically. What makes this project special is how it helps grid operators balance energy distribution more efficiently, reducing waste and costs. I'm particularly proud of getting the prediction accuracy within 10% of actual values – which might not sound impressive until you realize how chaotic weather patterns can be!",
    tech: ["AWS", "Python", "Machine Learning", "Time Series Analysis", "API Integration", "Flask"],
    media: { type: "image", src: "/images/wip.png" },
    links: [{ text: "Live Demo", url: "https://yourdomain.com/solarcast-demo" }, { text: "GitHub", url: "https://github.com/Lactoseandtolerance/solar_forecast_azure" }]
  }
];
