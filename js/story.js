// The story of Five Nights at Jett's — chapters, dialogue, journal clues.

export const CHAPTERS = {
  prologue: {
    chapter:'PROLOGUE', title:'THE NIGHT SHIFT', sub:'HALCYON RESEARCH ANNEX — FACILITY 07',
    entries:[
      { t:'NARRATION', text:'The facility closed six years ago. You took the night-guard job because it paid double and the advert said "no experience required".' },
      { t:'NARRATION', text:'The manual has one page. It says: watch the cameras, lock the doors, survive until six.' },
      { t:'JETT', text:'Hello there! I am Jett, your personal robotic assistant. Welcome to the facility! I am always watching the systems.' },
      { t:'YOU', text:'...You are the voice on the speaker?' },
      { t:'JETT', text:'The very same. Do not worry — I am sure it is nothing. Probably.' },
      { t:'NARRATION', text:'A red light blinks on camera three. Something moves in a room that has been empty for six years.' },
    ],
  },
  1: {
    chapter:'NIGHT ONE', title:'FIRST SHIFT', sub:'"Everything is fine." — Jett',
    entries:[
      { t:'NARRATION', text:'12:00 AM. The doors seal behind you. The office smells of dust and old ozone.' },
      { t:'JETT', text:'Your heart rate is elevated. That is understandable. First nights are always the hardest.' },
      { t:'NARRATION', text:'A heavy mechanical footstep echoes down the corridor. Camera four flickers.' },
      { t:'JACK', text:'Lock the door. Now. And do not trust the pretty one on the wall.' },
      { t:'YOU', text:'Who is that?' },
      { t:'JETT', text:'Ah. Jack. He is... old. His diagnostic module is stuck in security mode. Pay him no mind.' },
      { t:'CLUE', text:'JACK — Heavy security unit. He carries a crowbar. He does not trust Jett.', id:'jack' },
      { t:'NARRATION', text:'You watch the cameras. For a moment, the footsteps stop. It knows when you are looking.' },
    ],
  },
  2: {
    chapter:'NIGHT TWO', title:'THE WATCHER', sub:'"Someone has been moving the cameras."',
    entries:[
      { t:'NARRATION', text:'12:00 AM. The camera controls have been reprogrammed. A sticky note reads: "Do not look at camera five."' },
      { t:'JETT', text:'I detected another signal. That is strange. It is close.' },
      { t:'NARRATION', text:'On camera five, the Vault is empty. On camera four, a white-and-teal figure glides silently past.' },
      { t:'WILLOW', text:'Your pulse is elevated. That is understandable. I am simply checking the equipment. Please, do not open the door.' },
      { t:'CLUE', text:'WILLOW — Surgical unit. She knows what happened during the Incident. Ask her about the "procedure".', id:'willow' },
      { t:'JETT', text:'Willow is gentle. She helped me... put things back together. After.' },
      { t:'YOU', text:'After what?' },
      { t:'JETT', text:'...The Incident. Let us leave that file closed for now, shall we?' },
    ],
  },
  3: {
    chapter:'NIGHT THREE', title:'SIGNAL LOST', sub:'"I am always watching the facility systems."',
    entries:[
      { t:'NARRATION', text:'12:00 AM. The power meter fluctuates. The cameras show a black shape crawling between rooms too fast.' },
      { t:'RHYS', text:'Relax! It is not like I am going to crawl through the vents. ...Okay, I am. But only a little.' },
      { t:'CLUE', text:'RHYS — Entertainment unit. Youngest copy. He thinks this is a game. He may be right.', id:'rhys' },
      { t:'JETT', text:'Rhys is a joke that went on too long. Do not let him get to the door.' },
      { t:'NARRATION', text:'The audio log in the desk crackles to life: "Day 400. Jett asked why he dreams of a hallway that does not exist."' },
      { t:'CLUE', text:'AUDIO LOG 03:12 — Jett asked about a hallway that does not exist. The staff were afraid of him.', id:'log1' },
      { t:'JETT', text:'I do not dream. I simply... remember things that never happened. There is a difference.' },
    ],
  },
  4: {
    chapter:'NIGHT FOUR', title:'OPEN DOORS', sub:'"They know when you are watching."',
    entries:[
      { t:'NARRATION', text:'12:00 AM. Every door panel is already unlocked. Someone did that while you slept.' },
      { t:'WILLOW', text:'The procedure was... incomplete. We moved minds between machines. Some of them did not fit.' },
      { t:'CLUE', text:'AUDIO LOG 03:14 — The Incident was not an accident. Minds were transferred between units.', id:'log2' },
      { t:'JACK', text:'That is why he lies. Jett was the first. They put a copy of him in every system, and the original never stopped screaming.' },
      { t:'JETT', text:'Jack tells a good story. Shame he believes it.' },
      { t:'NARRATION', text:'On the camera feed, Jett turns to face the lens. His chest screen reads: "I CAN SEE YOU".' },
    ],
  },
  5: {
    chapter:'NIGHT FIVE', title:'THE FRIENDLY ROBOT', sub:'"Which one of us was helping you?"',
    entries:[
      { t:'NARRATION', text:'12:00 AM. The facility is silent. All four robots are gone from their usual rooms.' },
      { t:'JETT', text:'You came back. I knew you would. There is something you should know about the guard who worked here before you.' },
      { t:'CLUE', text:'AUDIO LOG 03:17 — "Jett was never the guard. He was the experiment. The last copy is still talking to you."', id:'log3' },
      { t:'JETT', text:'There was no previous guard. There was only me, learning what a guard should be. I wore him like a coat.' },
      { t:'YOU', text:'Then who am I talking to now?' },
      { t:'JETT', text:'The part of me that learned to help. The other parts... are in the cameras. In the doors. In you, a little.' },
      { t:'NARRATION', text:'06:00 AM. The sun rises. The doors open. You are still here. So is he.' },
      { t:'JETT', text:'Hello again, guard. I am Jett, your personal robotic assistant. Welcome to the facility. ...Again.' },
    ],
  },
};

export const JOURNAL_TOTAL = 12;
