export interface VideoGuide {
  url: string;
  title: string;
  creator: string;
  sourceUrl: string;
  checkedAt: string;
}

// Only IDs with fetched public video metadata and an exact movement match belong here.
export const videoGuides: Record<string, VideoGuide> = {
  squat: {
    url: "https://www.youtube.com/watch?v=RClKKQqsvXA",
    title: "How to Perform the Bodyweight Squat - Exercise Tutorial",
    creator: "Buff Dudes Workouts",
    sourceUrl:
      "https://www.youtube.com/playlist?list=PLTf-ZXYjmIgaZBvmLWkdpuVLZihHpj7bA",
    checkedAt: "2026-11-26",
  },
  "split-squat": {
    url: "https://www.youtube.com/watch?v=REflwhg0jNs",
    title: "Bodyweight Split Squat (Exercise Library)",
    creator: "Horton Barbell",
    sourceUrl: "https://www.youtube.com/watch?v=REflwhg0jNs",
    checkedAt: "2026-11-26",
  },
  "reverse-lunge": {
    url: "https://www.youtube.com/watch?v=7pkeQFzJR9g",
    title:
      "How to Perform Forward and Reverse Lunges | Bodyweight Exercise Tutorial",
    creator: "Buff Dudes Workouts",
    sourceUrl:
      "https://www.youtube.com/playlist?list=PLTf-ZXYjmIgaZBvmLWkdpuVLZihHpj7bA",
    checkedAt: "2026-11-26",
  },
  "single-bridge": {
    url: "https://www.youtube.com/watch?v=onibEea6FHE",
    title:
      "How to Perform Single Leg Glute Bridges | Bodyweight Exercise Tutorial",
    creator: "Buff Dudes Workouts",
    sourceUrl:
      "https://www.youtube.com/playlist?list=PLTf-ZXYjmIgaZBvmLWkdpuVLZihHpj7bA",
    checkedAt: "2026-11-26",
  },
  "knee-push-up": {
    url: "https://www.youtube.com/watch?v=jWxvty2KROs",
    title: "How to Do：KNEE PUSH-UPS",
    creator: "Leap Fitness",
    sourceUrl: "https://www.youtube.com/watch?v=jWxvty2KROs",
    checkedAt: "2026-11-26",
  },
  "glute-bridge": {
    url: "https://www.youtube.com/watch?v=fYhaWTVdUzw",
    title: "Bodyweight Glute-Bridges | Exercise Tutorial",
    creator: "Ben Berluti",
    sourceUrl: "https://www.youtube.com/watch?v=fYhaWTVdUzw",
    checkedAt: "2026-11-26",
  },
  "side-plank": {
    url: "https://www.youtube.com/watch?v=Oe9Tp9SvTCE",
    title: "How To Do A Side Plank",
    creator: "PureGym",
    sourceUrl: "https://www.youtube.com/watch?v=Oe9Tp9SvTCE",
    checkedAt: "2026-11-26",
  },
  "db-split": {
    url: "https://www.youtube.com/watch?v=4Qnfw1FqWxQ",
    title: "Bulgarian Split Squats Exercise Tutorial | Dumbbell Split Squat",
    creator: "Lift With Michelle - Exercise Form Tutorials",
    sourceUrl: "https://www.youtube.com/watch?v=4Qnfw1FqWxQ",
    checkedAt: "2026-11-26",
  },
  "db-lunge": {
    url: "https://www.youtube.com/watch?v=sjlsISvHyZs",
    title: "How To: Dumbbell Reverse Lunge",
    creator: "ScottHermanFitness",
    sourceUrl: "https://www.youtube.com/watch?v=sjlsISvHyZs",
    checkedAt: "2026-11-26",
  },
  "db-bridge": {
    url: "https://www.youtube.com/watch?v=V-Pk0ZfoszU",
    title: "How to Do a Dumbbell Glute Bridge",
    creator: "Chris Gates Fitness",
    sourceUrl: "https://www.youtube.com/watch?v=V-Pk0ZfoszU",
    checkedAt: "2026-11-26",
  },
  "db-rdl": {
    url: "https://www.youtube.com/watch?v=IJdUtnxAmNo",
    title: "Dumbbell Romanian Deadlift | Exercise Technique Library",
    creator: "Dr. Jacob Goodin",
    sourceUrl: "https://www.youtube.com/watch?v=IJdUtnxAmNo",
    checkedAt: "2026-11-26",
  },
  "db-row": {
    url: "https://www.youtube.com/watch?v=6TSP1TRMUzs",
    title: "How To: Dumbbell Bent-Over Row",
    creator: "ScottHermanFitness",
    sourceUrl: "https://www.youtube.com/watch?v=6TSP1TRMUzs",
    checkedAt: "2026-11-26",
  },
  "db-one-row": {
    url: "https://www.youtube.com/watch?v=pYcpY20QaE8",
    title: "How To: Dumbbell Bent-Over Row (Single-Arm)",
    creator: "ScottHermanFitness",
    sourceUrl: "https://www.youtube.com/watch?v=pYcpY20QaE8",
    checkedAt: "2026-11-26",
  },
  "db-press": {
    url: "https://www.youtube.com/watch?v=qEwKCR5JCog",
    title: "How To: Dumbbell Shoulder Press",
    creator: "ScottHermanFitness",
    sourceUrl: "https://www.youtube.com/watch?v=qEwKCR5JCog",
    checkedAt: "2026-11-26",
  },
  "db-lateral": {
    url: "https://www.youtube.com/watch?v=WJm9zA2NY8E",
    title: "How To Dumbbell Lateral Raise - The Right Way! (BIG SHOULDERS!)",
    creator: "Mind Pump TV",
    sourceUrl: "https://www.youtube.com/watch?v=WJm9zA2NY8E",
    checkedAt: "2026-11-26",
  },
  "db-rear": {
    url: "https://www.youtube.com/watch?v=rQhdsa5QdVU",
    title: "How to Perform the Standing Rear Delt Raise / Reverse Dumbbell Fly",
    creator: "Brian Schmitt Fitness",
    sourceUrl: "https://www.youtube.com/watch?v=rQhdsa5QdVU",
    checkedAt: "2026-11-26",
  },
  "db-curl": {
    url: "https://www.youtube.com/watch?v=sAq_ocpRh_I",
    title: "How To: Alternating Dumbbell Curl",
    creator: "ScottHermanFitness",
    sourceUrl: "https://www.youtube.com/watch?v=sAq_ocpRh_I",
    checkedAt: "2026-11-26",
  },
  "db-hammer": {
    url: "https://www.youtube.com/watch?v=zC3nLlEvin4",
    title: "How To: Dumbbell Hammer Curl",
    creator: "ScottHermanFitness",
    sourceUrl: "https://www.youtube.com/watch?v=zC3nLlEvin4",
    checkedAt: "2026-11-26",
  },
  "db-triceps": {
    url: "https://www.youtube.com/watch?v=dcxx1dBPueo",
    title: "Get Stronger Triceps: Beginner's Guide to Overhead DB Extensions!",
    creator: "Chris Ryan Fitness",
    sourceUrl: "https://www.youtube.com/watch?v=dcxx1dBPueo",
    checkedAt: "2026-11-26",
  },
  "db-calf": {
    url: "https://www.youtube.com/watch?v=KcTEGifMTDY",
    title: "Dumbbell Single Leg Standing Calf Raise",
    creator: "OPEX Fitness",
    sourceUrl: "https://www.youtube.com/watch?v=KcTEGifMTDY",
    checkedAt: "2026-11-26",
  },
  "bb-row": {
    url: "https://www.youtube.com/watch?v=9efgcAjQe7E",
    title: "How To: Barbell Bent-Over Row",
    creator: "ScottHermanFitness",
    sourceUrl: "https://www.youtube.com/watch?v=9efgcAjQe7E",
    checkedAt: "2026-11-26",
  },
  "bb-curl": {
    url: "https://www.youtube.com/watch?v=kwG2ipFRgfo",
    title: "How to Do a Barbell Curl | Arm Workout",
    creator: "Howcast",
    sourceUrl: "https://www.youtube.com/watch?v=kwG2ipFRgfo",
    checkedAt: "2026-11-26",
  },
  "band-pull": {
    url: "https://www.youtube.com/watch?v=2fmxGGtdbog",
    title: "How To: Resistance Band Pull Aparts",
    creator: "Live Lean TV Daily Exercises",
    sourceUrl: "https://www.youtube.com/watch?v=2fmxGGtdbog",
    checkedAt: "2026-11-26",
  },
  "band-curl": {
    url: "https://www.youtube.com/watch?v=AOIPbaxpv3o",
    title: "Mastering Biceps Curls with Resistance Bands | James Grage",
    creator: "Undersun Fitness",
    sourceUrl: "https://www.youtube.com/watch?v=AOIPbaxpv3o",
    checkedAt: "2026-11-26",
  },
  "band-rdl": {
    url: "https://www.youtube.com/watch?v=Ovf9qCoicP0",
    title: "Resistance Band Romanian Deadlift",
    creator: "Beth Wynn",
    sourceUrl: "https://www.youtube.com/watch?v=Ovf9qCoicP0",
    checkedAt: "2026-11-26",
  },
  "leg-press": {
    url: "https://www.youtube.com/watch?v=obqVU1u3Bfk",
    title: "Leg Press Tutorial (The RIGHT Way)",
    creator: "Casey Kelly",
    sourceUrl: "https://www.youtube.com/watch?v=obqVU1u3Bfk",
    checkedAt: "2026-11-26",
  },
  "leg-extension": {
    url: "https://www.youtube.com/watch?v=9GDsUhPCmd8",
    title:
      "How to Use the TRUE Fitness Palladium Series Seated Leg Extension | Proper Form",
    creator: "Final Round Training",
    sourceUrl: "https://www.youtube.com/watch?v=9GDsUhPCmd8",
    checkedAt: "2026-11-26",
  },
  "chest-press": {
    url: "https://www.youtube.com/watch?v=xUm0BiZCWlQ",
    title: "How To: Chest Press (Cybex)",
    creator: "ScottHermanFitness",
    sourceUrl: "https://www.youtube.com/watch?v=xUm0BiZCWlQ",
    checkedAt: "2026-11-26",
  },
  "machine-shoulder": {
    url: "https://www.youtube.com/watch?v=7ijGii2c02o",
    title: "Exercise Tutorial - Machine Shoulder Press",
    creator: "The Muscle Mentors",
    sourceUrl: "https://www.youtube.com/watch?v=7ijGii2c02o",
    checkedAt: "2026-11-26",
  },
  "push-up": {
    url: "https://www.youtube.com/watch?v=Lz4VOh4iJdg",
    title: "How to Perform Push-Ups - Bodyweight Exercise Tutorial",
    creator: "Buff Dudes Workouts",
    sourceUrl:
      "https://www.youtube.com/playlist?list=PLTf-ZXYjmIgaZBvmLWkdpuVLZihHpj7bA",
    checkedAt: "2026-11-26",
  },
  "pike-push-up": {
    url: "https://www.youtube.com/watch?v=5wsTCNweCpQ",
    title:
      "How to Perform the Pike Push | Bodyweight Shoulders Exercise Tutorial",
    creator: "Buff Dudes Workouts",
    sourceUrl:
      "https://www.youtube.com/playlist?list=PLTf-ZXYjmIgaZBvmLWkdpuVLZihHpj7bA",
    checkedAt: "2026-11-26",
  },
  "calf-raise": {
    url: "https://www.youtube.com/watch?v=jfMAcxniY84",
    title: "Bodyweight Calf Raises",
    creator: "Gains Without Pain - Alexander Cortes",
    sourceUrl: "https://www.youtube.com/watch?v=jfMAcxniY84",
    checkedAt: "2026-11-26",
  },
  plank: {
    url: "https://www.youtube.com/watch?v=3QZlgJ40LfU",
    title: "Demonstration of a Forearm Plank",
    creator: "Hospital for Special Surgery",
    sourceUrl: "https://www.youtube.com/watch?v=3QZlgJ40LfU",
    checkedAt: "2026-11-26",
  },
  "dead-bug": {
    url: "https://www.youtube.com/watch?v=g_BYB0R-4Ws",
    title: "Core Exercise: Dead Bug",
    creator: "Children's Hospital Colorado",
    sourceUrl: "https://www.youtube.com/watch?v=g_BYB0R-4Ws",
    checkedAt: "2026-11-26",
  },
  "db-goblet": {
    url: "https://www.youtube.com/watch?v=CkFzgR55gho",
    title: "How to Perform Dumbbell Goblet Squat",
    creator: "Physique Development",
    sourceUrl: "https://www.youtube.com/watch?v=CkFzgR55gho",
    checkedAt: "2026-11-26",
  },
  "db-floor": {
    url: "https://www.youtube.com/watch?v=uUGDRwge4F8",
    title: "How To: Dumbbell Floor Press",
    creator: "ScottHermanFitness",
    sourceUrl: "https://www.youtube.com/watch?v=uUGDRwge4F8",
    checkedAt: "2026-11-26",
  },
  "bb-deadlift": {
    url: "https://www.youtube.com/watch?v=VL5Ab0T07e4",
    title: "Build A Bigger Deadlift With Perfect Technique (Conventional Form)",
    creator: "Jeff Nippard",
    sourceUrl: "https://www.youtube.com/watch?v=VL5Ab0T07e4",
    checkedAt: "2026-11-26",
  },
  "bb-rdl": {
    url: "https://www.youtube.com/watch?v=SprLC_YiyBU",
    title: "Barbell RDL",
    creator: "Kraken Exercise Library",
    sourceUrl: "https://www.youtube.com/watch?v=SprLC_YiyBU",
    checkedAt: "2026-11-26",
  },
  "machine-row": {
    url: "https://www.youtube.com/watch?v=Krq1dakeC-U",
    title: "Seated Row Machine Row",
    creator: "OPEX Fitness",
    sourceUrl: "https://www.youtube.com/watch?v=Krq1dakeC-U",
    checkedAt: "2026-11-26",
  },
  "band-row": {
    url: "https://www.youtube.com/watch?v=TBNt2DBvkl4",
    title: "How To: Resistance Band Seated Row",
    creator: "Live Lean TV Daily Exercises",
    sourceUrl: "https://www.youtube.com/watch?v=TBNt2DBvkl4",
    checkedAt: "2026-11-26",
  },
  "leg-curl": {
    url: "https://www.youtube.com/watch?v=IOufFLwNOTU",
    title: "Exercise Tutorial: Technogym Seated Leg Curl Machine",
    creator: "Travis Tarrant",
    sourceUrl: "https://www.youtube.com/watch?v=IOufFLwNOTU",
    checkedAt: "2026-11-26",
  },
  pulldown: {
    url: "https://www.youtube.com/watch?v=R6iS037NItA",
    title: "How To Use the Hoist Fitness Lat Pulldown / Low Row",
    creator: "soolisAI",
    sourceUrl: "https://www.youtube.com/watch?v=R6iS037NItA",
    checkedAt: "2026-11-26",
  },
};
