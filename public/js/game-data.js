// Five Nights at Jett's — characters, nights, and facility layout.

export const ROBOTS = {
  jett:   { name:'JETT',   color:'#ff3b30', eye:'#ff3b30', voice:'troy',  speed:1.0,  danger:0.7, desc:'Your friendly assistant. Always watching.' },
  jack:   { name:'JACK',   color:'#ffb43b', eye:'#ffb43b', voice:'troy',  speed:0.75, danger:1.0, desc:'Heavy security unit. Carries a crowbar.' },
  willow: { name:'WILLOW', color:'#5ab8ff', eye:'#5ab8ff', voice:'troy',  speed:1.15, danger:0.85,desc:'Surgical unit. Precise. Unnervingly calm.' },
  rhys:   { name:'RHYS',   color:'#4ff0d0', eye:'#4ff0d0', voice:'troy',  speed:1.35, danger:0.9, desc:'Youngest unit. Loves a good scare.' },
};
export const ROBOT_IDS = Object.keys(ROBOTS);

// Camera layout: nodes a robot can travel between.
export const CAMERAS = [
  { id:'cam1', name:'CAM 01 // RECEPTION',  pos:[0,0],  label:'RECEPTION' },
  { id:'cam2', name:'CAM 02 // SECURITY',   pos:[10,0], label:'SECURITY' },
  { id:'cam3', name:'CAM 03 // LABORATORY', pos:[10,9], label:'LABORATORY' },
  { id:'cam4', name:'CAM 04 // CORRIDOR',   pos:[0,9],  label:'CORRIDOR' },
  { id:'cam5', name:'CAM 05 // THE VAULT',  pos:[5,14], label:'THE VAULT' },
];
export const LINKS = [[0,1],[1,2],[2,4],[3,4],[0,3],[1,4],[2,0],[3,1]];

export const NIGHTS = [
  { n:1, name:'FIRST SHIFT',    duration:165, rate:.055, note:'Jett online. The others are still in storage.' },
  { n:2, name:'THE WATCHER',    duration:180, rate:.07, note:'Someone has been moving the cameras.' },
  { n:3, name:'SIGNAL LOST',    duration:195, rate:.085, note:'I detected another signal. That is strange.' },
  { n:4, name:'OPEN DOORS',     duration:210, rate:.1, note:'They know when you are watching.' },
  { n:5, name:'THE FRIENDLY ROBOT', duration:225, rate:.12, note:'You should not have come back.' },
];

// Opening cinematic scenes (shown before each night). Lines are shown as a
// sequence of captions over a slowly moving 3D camera.
export const CUTSCENES = {
  1:[
    {t:'NARRATION',text:'HALCYON RESEARCH ANNEX — 11:58 PM. The last guard left in a hurry.'},
    {t:'JETT',text:'Hello there! I am Jett, your personal robotic assistant. Welcome to the facility!'},
    {t:'NARRATION',text:'You step into the office. The cameras hum to life.'},
    {t:'JETT',text:'I am always watching the facility systems. Do not worry — I am sure it is nothing. Probably.'},
  ],
  2:[
    {t:'NARRATION',text:'11:58 PM. A note is taped to the terminal: "Do not look at camera five."'},
    {t:'JETT',text:'I detected another signal. That is strange. It is close.'},
    {t:'NARRATION',text:'Somewhere in the dark, metal feet shift on tile.'},
  ],
  3:[
    {t:'NARRATION',text:'11:58 PM. The cameras show an empty facility. Too empty.'},
    {t:'RHYS',text:'Relax! It is not like I am going to crawl through the vents. ...Okay, maybe a little.'},
  ],
  4:[
    {t:'NARRATION',text:'11:58 PM. Every door panel is already unlocked.'},
    {t:'JACK',text:'Lock the doors. Now. And do not trust the pretty one.'},
  ],
  5:[
    {t:'NARRATION',text:'11:58 PM. Silence. All four robots are gone from their rooms.'},
    {t:'JETT',text:'You came back. I knew you would. Which one of us was helping you?'},
  ],
};

export const POWER_CUT_LINES = [
  'The lights die. Every camera goes dark at once.',
  'Servos scream in the dark. They know the power is gone.',
  'Footsteps. Close. Closer.',
];

export const MORNING_LINES = {
  1: 'JETT: "You made it to six. I am impressed. Most people leave before the first hour."',
  2: 'JETT: "You left the camera on the Security room too long. I noticed. So did he."',
  3: 'JETT: "...I detected another signal. That is strange. It was you, watching yourself."',
  4: 'JETT: "You locked the doors. Good. But one of them can open them from the inside."',
  5: 'JETT: "You survived all five nights. There is only one question left: which one of us was helping you?"',
};

export const DEATH_LINES = {
  jett:   'JETT: "Oh. I thought you knew. I am always watching the facility systems. Including you."',
  jack:   'JACK: "Should have locked the door. I told you. Nobody listens to the tired one."',
  willow: 'WILLOW: "Your pulse stopped. How interesting. The procedure is finally complete."',
  rhys:   'RHYS: "Got you! Wow, your face — you should see it. See you on the next shift!"',
};
