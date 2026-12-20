import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const prisma = new PrismaClient();

function getQrKey(): Buffer {
  const raw = process.env.QR_ENCRYPTION_KEY;
  if (raw && /^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  const fallbackSeed = process.env.SESSION_SECRET ?? "hackops-local-fallback-key";
  return crypto.createHash("sha256").update(fallbackSeed).digest();
}

function makePass(seedLabel: string) {
  const rawToken = `hkop_seed_${crypto.createHash("sha256").update(seedLabel).digest("base64url").slice(0, 28)}`;
  const qrTokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const key = getQrKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(rawToken, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const qrTokenEncrypted = `${iv.toString("hex")}.${authTag.toString("hex")}.${encrypted.toString("hex")}`;
  const passCode = `HO-${crypto.createHash("md5").update(seedLabel).digest("hex").slice(0, 6).toUpperCase()}`;
  return { qrTokenHash, qrTokenEncrypted, passCode };
}

function weighted(
  criteria: Array<{ id: string; weight: number; maxScore: number }>,
  scores: Record<string, number>
) {
  let total = 0;
  for (const c of criteria) {
    total += ((scores[c.id] ?? 0) / c.maxScore) * c.weight;
  }
  return Math.round(total * 100) / 100;
}

async function main() {
  console.log("Seeding HackOps database...");

  // Clear existing data in dependency order for idempotent re-seeding
  await prisma.score.deleteMany();
  await prisma.judgeAssignment.deleteMany();
  await prisma.rubricCriterion.deleteMany();
  await prisma.rubric.deleteMany();
  await prisma.mentorTicket.deleteMany();
  await prisma.mentorAvailability.deleteMany();
  await prisma.checkIn.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.joinRequest.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.registration.deleteMany();
  await prisma.budgetItem.deleteMany();
  await prisma.sponsor.deleteMany();
  await prisma.eventTrack.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("HackOps2026!", 10);

  // 1. Core Users
  const organizer = await prisma.user.create({
    data: {
      email: "organizer@hackops.dev",
      name: "Ananya Kulkarni",
      passwordHash,
      role: "ORGANIZER",
      organization: "Meridian Engineering Society",
      title: "Lead Event Director",
      bio: "Runs annual student engineering events and open-source sprints.",
      skills: JSON.stringify(["Product", "DevOps"]),
    },
  });

  const mentors = await Promise.all([
    prisma.user.create({
      data: {
        email: "mentor@hackops.dev",
        name: "Priya Nair",
        passwordHash,
        role: "MENTOR",
        organization: "Vertex Systems",
        title: "Principal ML Engineer",
        bio: "Specializes in applied inference, RAG evaluation, and latency optimization.",
        skills: JSON.stringify(["Machine Learning", "Data Science", "Backend"]),
        githubUrl: "https://github.com/example-priya",
      },
    }),
    prisma.user.create({
      data: {
        email: "mentor.backend@hackops.dev",
        name: "David Chen",
        passwordHash,
        role: "MENTOR",
        organization: "Northstar Cloud",
        title: "Staff Backend Engineer",
        bio: "Distributed queues, PostgreSQL tuning, API design, and security reviews.",
        skills: JSON.stringify(["Backend", "Systems", "DevOps", "Security"]),
      },
    }),
    prisma.user.create({
      data: {
        email: "mentor.design@hackops.dev",
        name: "Kavya Menon",
        passwordHash,
        role: "MENTOR",
        organization: "Atelier Digital",
        title: "Lead Product Designer",
        bio: "Design systems, accessibility audits, and crisp demo storytelling.",
        skills: JSON.stringify(["UI/UX", "Frontend", "Product"]),
      },
    }),
  ]);

  const judges = await Promise.all([
    prisma.user.create({
      data: {
        email: "judge@hackops.dev",
        name: "Dr. Vikram Rao",
        passwordHash,
        role: "JUDGE",
        organization: "Institute of Computing",
        title: "Associate Professor, Software Systems",
        bio: "Evaluates technical architecture, rigor, and real-world feasibility.",
        skills: JSON.stringify(["Systems", "Machine Learning"]),
      },
    }),
    prisma.user.create({
      data: {
        email: "judge.product@hackops.dev",
        name: "Sarah Jenkins",
        passwordHash,
        role: "JUDGE",
        organization: "Oakridge Ventures",
        title: "Partner",
        bio: "Focuses on problem clarity, adoption path, and sustainable business models.",
        skills: JSON.stringify(["Product", "UI/UX"]),
      },
    }),
    prisma.user.create({
      data: {
        email: "judge.systems@hackops.dev",
        name: "Arjun Deshmukh",
        passwordHash,
        role: "JUDGE",
        organization: "OpenCore Labs",
        title: "VP of Engineering",
        bio: "Open-source maintainer reviewing code quality and developer ergonomics.",
        skills: JSON.stringify(["Backend", "Frontend", "DevOps"]),
      },
    }),
  ]);

  const participantSpecs = [
    { email: "participant@hackops.dev", name: "Rohan Verma", org: "RV College of Engineering", skills: ["Frontend", "UI/UX", "Backend"], bio: "Full-stack builder focused on crisp operational dashboards." },
    { email: "meera@hackops.dev", name: "Meera Iyer", org: "PES University", skills: ["Machine Learning", "Data Science"], bio: "Works on time-series forecasting and edge inference." },
    { email: "kabir@hackops.dev", name: "Kabir Sharma", org: "BMS College", skills: ["Backend", "DevOps", "Systems"], bio: "Enjoys Rust, Go, and resilient PostgreSQL pipelines." },
    { email: "nisha@hackops.dev", name: "Nisha Patel", org: "IIIT Bangalore", skills: ["Frontend", "UI/UX"], bio: "Crafting accessible interfaces and design tokens." },
    { email: "dev@hackops.dev", name: "Dev Krishnan", org: "NIT Surathkal", skills: ["Backend", "Security"], bio: "Interested in auth hardening, zero-trust APIs, and observability." },
    { email: "tara@hackops.dev", name: "Tara Sen", org: "MIT Manipal", skills: ["Data Science", "Machine Learning"], bio: "NLP pipelines and geospatial analysis." },
    { email: "aditya@hackops.dev", name: "Aditya Joshi", org: "MSR Institute", skills: ["Mobile", "Frontend"], bio: "React Native and offline-first field tooling." },
    { email: "zoya@hackops.dev", name: "Zoya Khan", org: "RV College of Engineering", skills: ["UI/UX", "Product"], bio: "User research, prototyping, and pitch strategy." },
    { email: "sid@hackops.dev", name: "Siddharth Rao", org: "IIIT Hyderabad", skills: ["Systems", "Backend"], bio: "Compilers, build tools, and developer CLI ergonomics." },
    { email: "isha@hackops.dev", name: "Isha Gupta", org: "BITS Pilani", skills: ["Machine Learning", "Frontend"], bio: "Interactive model debugging and visualization." },
    { email: "omar@hackops.dev", name: "Omar Farooq", org: "PES University", skills: ["Backend", "Data Science"], bio: "Looking for a climate or dev-tools team." },
    { email: "elena@hackops.dev", name: "Elena Fernandes", org: "St. Joseph's University", skills: ["UI/UX", "Frontend", "Product"], bio: "Passionate about accessible civic tech." },
  ];

  const participants = await Promise.all(
    participantSpecs.map((spec) =>
      prisma.user.create({
        data: {
          email: spec.email,
          name: spec.name,
          passwordHash,
          role: "PARTICIPANT",
          organization: spec.org,
          skills: JSON.stringify(spec.skills),
          bio: spec.bio,
          githubUrl: `https://github.com/${spec.email.split("@")[0]}`,
        },
      })
    )
  );

  const now = new Date();
  const hoursFromNow = (h: number) => new Date(now.getTime() + h * 60 * 60 * 1000);

  // 2. Primary Live Event + Secondary Upcoming Event
  const mainEvent = await prisma.event.create({
    data: {
      slug: "meridian-hack-2026",
      title: "Meridian Hack 2026",
      tagline: "36 hours of practical engineering for open-source infrastructure and civic resilience.",
      description:
        "Meridian Hack brings student engineers, designers, and researchers together to build deployable open-source prototypes across four focused tracks. Teams work on-site with dedicated mentors, scheduled design reviews, and transparent rubric-based judging.",
      venue: "Halcyon Innovation Center, Main Atrium",
      startsAt: hoursFromNow(-18),
      endsAt: hoursFromNow(18),
      registrationDeadline: hoursFromNow(-24),
      submissionDeadline: hoursFromNow(14),
      maxTeamSize: 4,
      maxParticipants: 180,
      status: "LIVE",
      leaderboardPublished: false,
      organizerId: organizer.id,
    },
  });

  await prisma.event.create({
    data: {
      slug: "campus-systems-sprint-2027",
      title: "Campus Systems Sprint",
      tagline: "Weekend build sprint focused on distributed backends, developer tools, and reliability.",
      description:
        "An intimate 24-hour weekend sprint for 80 engineers exploring observability, local-first storage, and developer experience tooling.",
      venue: "Engineering Block C, Seminar Halls 1–4",
      startsAt: hoursFromNow(24 * 21),
      endsAt: hoursFromNow(24 * 22),
      registrationDeadline: hoursFromNow(24 * 14),
      submissionDeadline: hoursFromNow(24 * 22 - 2),
      maxTeamSize: 3,
      maxParticipants: 80,
      status: "REGISTRATION_OPEN",
      leaderboardPublished: false,
      organizerId: organizer.id,
      tracks: {
        create: [
          { name: "Observability", description: "Tracing, logging, and profiling tools.", colorHex: "#375A6E" },
          { name: "Storage & Sync", description: "Offline-first and distributed data layers.", colorHex: "#2B6A4F" },
        ],
      },
    },
  });

  // 3. Tracks for Main Event
  const [trackAI, trackDevTools, trackCivic, trackDesign] = await Promise.all([
    prisma.eventTrack.create({
      data: {
        eventId: mainEvent.id,
        name: "AI & Applied ML",
        description: "Practical inference, retrieval, evaluation, and edge ML workflows.",
        colorHex: "#C2592B",
      },
    }),
    prisma.eventTrack.create({
      data: {
        eventId: mainEvent.id,
        name: "Developer Tools",
        description: "CLIs, testing harnesses, observability, and workflow automation.",
        colorHex: "#375A6E",
      },
    }),
    prisma.eventTrack.create({
      data: {
        eventId: mainEvent.id,
        name: "Civic & Climate",
        description: "Public infrastructure, grid efficiency, and community coordination.",
        colorHex: "#2B6A4F",
      },
    }),
    prisma.eventTrack.create({
      data: {
        eventId: mainEvent.id,
        name: "Design & Accessibility",
        description: "Assistive software, inclusive web experiences, and human-centered tools.",
        colorHex: "#A96E18",
      },
    }),
  ]);

  // 4. Registrations (with hashed & encrypted QR passes)
  const registrations = await Promise.all(
    participants.map((p, idx) => {
      const pass = makePass(`${mainEvent.id}:${p.email}`);
      return prisma.registration.create({
        data: {
          userId: p.id,
          eventId: mainEvent.id,
          status: "CONFIRMED",
          dietaryNotes: idx % 4 === 0 ? "Vegetarian" : idx % 5 === 0 ? "Vegan" : "Standard",
          tshirtSize: ["S", "M", "L", "XL"][idx % 4],
          qrTokenHash: pass.qrTokenHash,
          qrTokenEncrypted: pass.qrTokenEncrypted,
          passCode: pass.passCode,
          registeredAt: hoursFromNow(-120 + idx * 4),
        },
      });
    })
  );

  // 5. Check-Ins (leave last 3 participants not checked in so no-show & live scan work nicely)
  for (let i = 0; i < 9; i++) {
    await prisma.checkIn.create({
      data: {
        registrationId: registrations[i].id,
        eventId: mainEvent.id,
        type: "CHECK_IN",
        scannedById: organizer.id,
        scannedAt: hoursFromNow(-17 + i * 0.15),
      },
    });
    if (i < 7) {
      await prisma.checkIn.create({
        data: {
          registrationId: registrations[i].id,
          eventId: mainEvent.id,
          type: "MEAL_LUNCH",
          scannedById: organizer.id,
          scannedAt: hoursFromNow(-6 + i * 0.08),
        },
      });
    }
    if (i < 6) {
      await prisma.checkIn.create({
        data: {
          registrationId: registrations[i].id,
          eventId: mainEvent.id,
          type: "SWAG",
          scannedById: organizer.id,
          scannedAt: hoursFromNow(-12 + i * 0.1),
        },
      });
    }
  }

  // 6. Teams & Memberships (5 teams; participants 10 & 11 are solo browsing teams)
  const teamGridPulse = await prisma.team.create({
    data: {
      eventId: mainEvent.id,
      trackId: trackCivic.id,
      name: "GridPulse",
      tagline: "Neighborhood outage heatmaps powered by low-bandwidth citizen pings.",
      description:
        "Aggregates solar inverter telemetry and SMS outage reports to prioritize municipal dispatch routes during extreme weather events.",
      tableNumber: "A-04",
      recruiting: true,
      lookingForSkills: JSON.stringify(["Data Science", "Backend"]),
      creatorId: participants[0].id,
      members: {
        create: [
          { userId: participants[0].id, role: "LEADER" },
          { userId: participants[1].id, role: "MEMBER" },
        ],
      },
    },
  });

  const teamTraceLine = await prisma.team.create({
    data: {
      eventId: mainEvent.id,
      trackId: trackDevTools.id,
      name: "TraceLine",
      tagline: "Zero-config regression profiler for pull requests.",
      description:
        "Captures lightweight flamegraphs in GitHub Actions and posts human-readable diff summaries comparing endpoint latency against main.",
      tableNumber: "A-11",
      recruiting: false,
      lookingForSkills: JSON.stringify([]),
      creatorId: participants[2].id,
      members: {
        create: [
          { userId: participants[2].id, role: "LEADER" },
          { userId: participants[8].id, role: "MEMBER" },
        ],
      },
    },
  });

  const teamClearRead = await prisma.team.create({
    data: {
      eventId: mainEvent.id,
      trackId: trackDesign.id,
      name: "ClearRead",
      tagline: "Live typography and contrast remediation assistant for public portals.",
      description:
        "Audits municipal web forms and generates drop-in CSS patches plus plain-language rewrites for screen-reader compliance.",
      tableNumber: "B-02",
      recruiting: true,
      lookingForSkills: JSON.stringify(["UI/UX", "Frontend"]),
      creatorId: participants[3].id,
      members: {
        create: [
          { userId: participants[3].id, role: "LEADER" },
          { userId: participants[7].id, role: "MEMBER" },
        ],
      },
    },
  });

  const teamFieldMesh = await prisma.team.create({
    data: {
      eventId: mainEvent.id,
      trackId: trackAI.id,
      name: "FieldMesh",
      tagline: "Offline-first crop disease triage using quantized vision models.",
      description:
        "Runs a 18MB quantized classifier on budget Android phones and syncs verified agronomy alerts whenever cellular coverage returns.",
      tableNumber: "B-08",
      recruiting: false,
      lookingForSkills: JSON.stringify([]),
      creatorId: participants[5].id,
      members: {
        create: [
          { userId: participants[5].id, role: "LEADER" },
          { userId: participants[6].id, role: "MEMBER" },
        ],
      },
    },
  });

  const teamShieldAudit = await prisma.team.create({
    data: {
      eventId: mainEvent.id,
      trackId: trackDevTools.id,
      name: "ShieldAudit",
      tagline: "Automated secret-rotation simulator for university dev clubs.",
      description:
        "Scans repos for leaked credentials, replays mock revocation steps, and tracks post-incident hygiene checklists.",
      tableNumber: "C-05",
      recruiting: true,
      lookingForSkills: JSON.stringify(["Security", "Frontend"]),
      creatorId: participants[4].id,
      members: {
        create: [
          { userId: participants[4].id, role: "LEADER" },
          { userId: participants[9].id, role: "MEMBER" },
        ],
      },
    },
  });

  // Pending join requests so Rohan (GridPulse leader) sees real incoming requests!
  await prisma.joinRequest.createMany({
    data: [
      {
        teamId: teamGridPulse.id,
        userId: participants[10].id,
        message: "I can help wire the geospatial ingestion API and PostGIS/SQLite queries.",
        status: "PENDING",
      },
      {
        teamId: teamClearRead.id,
        userId: participants[11].id,
        message: "Excited about civic accessibility — I specialize in WCAG audits and typography.",
        status: "PENDING",
      },
    ],
  });

  // 7. Submissions (4 submitted, 1 still in progress by GridPulse or submitted so participant can edit before deadline!)
  await prisma.submission.createMany({
    data: [
      {
        teamId: teamGridPulse.id,
        eventId: mainEvent.id,
        title: "GridPulse Municipal Outage Map",
        summary:
          "Real-time neighborhood power reliability board combining inverter webhooks, SMS fallbacks, and crew dispatch prioritization.",
        githubUrl: "https://github.com/hackops-demo/gridpulse",
        demoUrl: "https://youtu.be/dQw4w9WgXcQ",
        pitchDeckUrl: "https://docs.google.com/presentation/d/gridpulse-demo",
        techStack: JSON.stringify(["Next.js", "TypeScript", "SQLite", "Leaflet"]),
        submittedAt: hoursFromNow(-2),
      },
      {
        teamId: teamTraceLine.id,
        eventId: mainEvent.id,
        title: "TraceLine PR Latency Guard",
        summary:
          "Automated CI action that compares endpoint traces between feature branches and main with regression thresholds.",
        githubUrl: "https://github.com/hackops-demo/traceline",
        demoUrl: "https://youtu.be/traceline-demo",
        pitchDeckUrl: "https://docs.google.com/presentation/d/traceline-demo",
        techStack: JSON.stringify(["Go", "OpenTelemetry", "GitHub Actions", "React"]),
        submittedAt: hoursFromNow(-3),
      },
      {
        teamId: teamClearRead.id,
        eventId: mainEvent.id,
        title: "ClearRead Civic Accessibility Patcher",
        summary:
          "Browser extension and CLI that identifies contrast failures, reading-level friction, and keyboard traps on public forms.",
        githubUrl: "https://github.com/hackops-demo/clearread",
        demoUrl: "https://youtu.be/clearread-demo",
        pitchDeckUrl: "https://docs.google.com/presentation/d/clearread-demo",
        techStack: JSON.stringify(["TypeScript", "Playwright", "Axe-core", "Tailwind CSS"]),
        submittedAt: hoursFromNow(-2.5),
      },
      {
        teamId: teamFieldMesh.id,
        eventId: mainEvent.id,
        title: "FieldMesh Offline Agronomy Triage",
        summary:
          "Edge vision model diagnosing common leaf blights without internet connectivity, syncing batch reports via CRDTs.",
        githubUrl: "https://github.com/hackops-demo/fieldmesh",
        demoUrl: "https://youtu.be/fieldmesh-demo",
        pitchDeckUrl: "https://docs.google.com/presentation/d/fieldmesh-demo",
        techStack: JSON.stringify(["ONNX", "React Native", "Python", "SQLite"]),
        submittedAt: hoursFromNow(-1.5),
      },
    ],
  });

  // 8. Mentor Availability & Help Queue
  await prisma.mentorAvailability.createMany({
    data: [
      {
        eventId: mainEvent.id,
        mentorId: mentors[0].id,
        isAvailable: true,
        specialtyTracks: JSON.stringify(["AI & Applied ML", "Data Science"]),
        location: "Mentor Bay 1",
        statusNote: "Available for model eval & latency reviews",
      },
      {
        eventId: mainEvent.id,
        mentorId: mentors[1].id,
        isAvailable: true,
        specialtyTracks: JSON.stringify(["Developer Tools", "Backend", "Security"]),
        location: "Mentor Bay 2",
        statusNote: "Helping with Docker, DB indexing & API auth",
      },
      {
        eventId: mainEvent.id,
        mentorId: mentors[2].id,
        isAvailable: false,
        specialtyTracks: JSON.stringify(["Design & Accessibility", "UI/UX"]),
        location: "Atrium Table D",
        statusNote: "In a 15-min UX critique with ClearRead",
      },
    ],
  });

  await prisma.mentorTicket.createMany({
    data: [
      {
        eventId: mainEvent.id,
        teamId: teamGridPulse.id,
        trackId: trackCivic.id,
        createdById: participants[0].id,
        tableNumber: "A-04",
        title: "WebSocket reconnect bursts under throttled 3G",
        description:
          "Our outage map clients drop and re-subscribe rapidly when simulating poor cellular links. Need advice on exponential backoff vs SSE.",
        status: "PENDING",
        priority: "HIGH",
        createdAt: hoursFromNow(-0.35),
      },
      {
        eventId: mainEvent.id,
        teamId: teamShieldAudit.id,
        trackId: trackDevTools.id,
        createdById: participants[4].id,
        tableNumber: "C-05",
        title: "GitHub App webhook signature verification failing",
        description:
          "HMAC-SHA256 digest mismatches after JSON body parsing in Next.js route handler.",
        status: "PENDING",
        priority: "NORMAL",
        createdAt: hoursFromNow(-0.2),
      },
      {
        eventId: mainEvent.id,
        teamId: teamFieldMesh.id,
        trackId: trackAI.id,
        createdById: participants[5].id,
        claimedById: mentors[0].id,
        tableNumber: "B-08",
        title: "ONNX quantization accuracy drop on dark leaf photos",
        description:
          "INT8 model loses ~11% recall on low-light samples compared to FP16 baseline.",
        status: "IN_PROGRESS",
        priority: "HIGH",
        createdAt: hoursFromNow(-1.1),
        claimedAt: hoursFromNow(-0.9),
        startedAt: hoursFromNow(-0.75),
      },
      {
        eventId: mainEvent.id,
        teamId: teamClearRead.id,
        trackId: trackDesign.id,
        createdById: participants[3].id,
        claimedById: mentors[2].id,
        tableNumber: "B-02",
        title: "Review pitch deck story flow & live demo script",
        description: "Want feedback on structuring our 3-minute accessibility demo for judges.",
        status: "CLAIMED",
        priority: "NORMAL",
        createdAt: hoursFromNow(-0.8),
        claimedAt: hoursFromNow(-0.6),
      },
      {
        eventId: mainEvent.id,
        teamId: teamTraceLine.id,
        trackId: trackDevTools.id,
        createdById: participants[2].id,
        claimedById: mentors[1].id,
        tableNumber: "A-11",
        title: "PostgreSQL index strategy for trace span lookups",
        description: "Queries scanning 2M span rows take 480ms; need composite index recommendation.",
        status: "RESOLVED",
        priority: "NORMAL",
        feedbackNotes:
          "Added composite index on (build_id, service_name, started_at) and pruned unused payload column. Query dropped to 14ms.",
        createdAt: hoursFromNow(-4.5),
        claimedAt: hoursFromNow(-4.2),
        startedAt: hoursFromNow(-4.1),
        resolvedAt: hoursFromNow(-3.6),
      },
      {
        eventId: mainEvent.id,
        teamId: teamGridPulse.id,
        trackId: trackCivic.id,
        createdById: participants[1].id,
        claimedById: mentors[0].id,
        tableNumber: "A-04",
        title: "Data cleaning for municipal feeder CSV",
        description: "Missing timestamps and duplicate meter IDs skewing rolling uptime chart.",
        status: "RESOLVED",
        priority: "LOW",
        feedbackNotes: "Deduplicated by (meter_id, bucket_5m) and interpolated gaps under 15 minutes.",
        createdAt: hoursFromNow(-6.0),
        claimedAt: hoursFromNow(-5.7),
        startedAt: hoursFromNow(-5.5),
        resolvedAt: hoursFromNow(-5.1),
      },
    ],
  });

  // 9. Judging Rubric (Innovation 30%, Technical Depth 30%, UI/UX 20%, Business Viability 20%)
  const rubric = await prisma.rubric.create({
    data: {
      eventId: mainEvent.id,
      name: "Meridian Hack 2026 Official Rubric",
      description: "Weighted evaluation across engineering execution, usability, and operational viability.",
    },
  });

  const criteria = await Promise.all([
    prisma.rubricCriterion.create({
      data: {
        rubricId: rubric.id,
        name: "Innovation",
        description: "Originality of the approach and clarity of the problem insight.",
        weight: 30,
        maxScore: 10,
        sortOrder: 0,
      },
    }),
    prisma.rubricCriterion.create({
      data: {
        rubricId: rubric.id,
        name: "Technical Depth",
        description: "Architecture soundness, implementation completeness, and reliability.",
        weight: 30,
        maxScore: 10,
        sortOrder: 1,
      },
    }),
    prisma.rubricCriterion.create({
      data: {
        rubricId: rubric.id,
        name: "UI/UX",
        description: "Visual clarity, usability, accessibility, and demo polish.",
        weight: 20,
        maxScore: 10,
        sortOrder: 2,
      },
    }),
    prisma.rubricCriterion.create({
      data: {
        rubricId: rubric.id,
        name: "Business Viability",
        description: "Deployment feasibility, adoption path, and measurable impact.",
        weight: 20,
        maxScore: 10,
        sortOrder: 3,
      },
    }),
  ]);

  // 10. Judge Assignments (all 3 judges assigned to the 4 submitted teams; ShieldAudit pending submission)
  const assignedTeams = [teamGridPulse, teamTraceLine, teamClearRead, teamFieldMesh];
  for (const judge of judges) {
    for (const team of assignedTeams) {
      await prisma.judgeAssignment.create({
        data: {
          eventId: mainEvent.id,
          judgeId: judge.id,
          teamId: team.id,
        },
      });
    }
  }

  // 11. Scores — intentionally crafted so:
  // - Judge 1 (Dr. Vikram) is slightly stricter than Judge 2 (Sarah), illustrating z-score normalization
  // - GridPulse & TraceLine end up tightly tied for 1st/2nd so tie-detection visibly triggers!
  // - Judge 1 still has FieldMesh left as DRAFT so evaluator can live-submit a scorecard!
  const [cInnov, cTech, cUx, cBiz] = criteria;
  const scoreSpecs: Array<{
    judgeIdx: number;
    teamId: string;
    vals: [number, number, number, number];
    status: "DRAFT" | "SUBMITTED";
    notes: string;
  }> = [
    // Dr. Vikram Rao (strict technical grader)
    { judgeIdx: 0, teamId: teamGridPulse.id, vals: [8, 8, 8, 8], status: "SUBMITTED", notes: "Clean fallback architecture for intermittent connectivity. Solid demo." },
    { judgeIdx: 0, teamId: teamTraceLine.id, vals: [8, 8, 8, 8], status: "SUBMITTED", notes: "Practical CI integration with minimal overhead. Well scoped." },
    { judgeIdx: 0, teamId: teamClearRead.id, vals: [7, 7, 9, 6], status: "SUBMITTED", notes: "Thoughtful accessibility UX, though automated CSS patching needs guardrails." },
    { judgeIdx: 0, teamId: teamFieldMesh.id, vals: [8, 9, 7, 7], status: "DRAFT", notes: "Strong quantization benchmarks; finalizing review after live Q&A." },

    // Sarah Jenkins (generous product grader)
    { judgeIdx: 1, teamId: teamGridPulse.id, vals: [9, 9, 9, 9], status: "SUBMITTED", notes: "Strong civic urgency and clear municipal pilot path." },
    { judgeIdx: 1, teamId: teamTraceLine.id, vals: [9, 9, 9, 9], status: "SUBMITTED", notes: "Developers will adopt this immediately in PR workflows." },
    { judgeIdx: 1, teamId: teamClearRead.id, vals: [8, 8, 10, 8], status: "SUBMITTED", notes: "Best interface craft of the cohort. Clear audience." },
    { judgeIdx: 1, teamId: teamFieldMesh.id, vals: [9, 8, 7, 9], status: "SUBMITTED", notes: "High real-world impact for rural deployments." },

    // Arjun Deshmukh (balanced grader)
    { judgeIdx: 2, teamId: teamGridPulse.id, vals: [9, 8, 8, 8], status: "SUBMITTED", notes: "Well-executed data model and reliable map rendering." },
    { judgeIdx: 2, teamId: teamTraceLine.id, vals: [9, 8, 8, 8], status: "SUBMITTED", notes: "Clean Go binary and clear regression diff report." },
    { judgeIdx: 2, teamId: teamClearRead.id, vals: [8, 7, 9, 7], status: "SUBMITTED", notes: "Impressive live patch preview; good open-source roadmap." },
    { judgeIdx: 2, teamId: teamFieldMesh.id, vals: [8, 8, 7, 7], status: "SUBMITTED", notes: "Good offline sync story; mobile UX can be simplified." },
  ];

  for (const spec of scoreSpecs) {
    const map = {
      [cInnov.id]: spec.vals[0],
      [cTech.id]: spec.vals[1],
      [cUx.id]: spec.vals[2],
      [cBiz.id]: spec.vals[3],
    };
    await prisma.score.create({
      data: {
        eventId: mainEvent.id,
        judgeId: judges[spec.judgeIdx].id,
        teamId: spec.teamId,
        rubricId: rubric.id,
        criterionScoresJson: JSON.stringify(map),
        weightedTotal: weighted(criteria, map),
        notes: spec.notes,
        status: spec.status,
        submittedAt: spec.status === "SUBMITTED" ? hoursFromNow(-0.5) : null,
      },
    });
  }

  // 12. Sponsors ($38,000 confirmed + $4,500 pending)
  await prisma.sponsor.createMany({
    data: [
      {
        eventId: mainEvent.id,
        name: "Northstar Cloud",
        tier: "PLATINUM",
        amount: 18000,
        contactName: "Maya Subramanian",
        contactEmail: "maya@northstar.example",
        website: "https://northstar.example",
        status: "CONFIRMED",
        notes: "Headline infrastructure sponsor; covers venue & primary prize pool.",
      },
      {
        eventId: mainEvent.id,
        name: "Vertex Systems",
        tier: "GOLD",
        amount: 11000,
        contactName: "Raghavendra Pai",
        contactEmail: "rpai@vertex.example",
        website: "https://vertex.example",
        status: "CONFIRMED",
        notes: "Provides ML mentorship and API credits.",
      },
      {
        eventId: mainEvent.id,
        name: "OpenCore Labs",
        tier: "SILVER",
        amount: 6000,
        contactName: "Leah Brooks",
        contactEmail: "leah@opencore.example",
        status: "CONFIRMED",
        notes: "Supports Developer Tools track awards.",
      },
      {
        eventId: mainEvent.id,
        name: "Halcyon Coffee Roasters",
        tier: "COMMUNITY",
        amount: 3000,
        contactName: "Nikhil Rao",
        contactEmail: "hello@halcyoncoffee.example",
        status: "CONFIRMED",
        notes: "Midnight espresso bar and breakfast sponsorship.",
      },
      {
        eventId: mainEvent.id,
        name: "Kestrel Dev Foundation",
        tier: "SILVER",
        amount: 4500,
        contactName: "Priyanka Das",
        contactEmail: "grants@kestrel.example",
        status: "PENDING",
        notes: "Awaiting final invoice sign-off.",
      },
    ],
  });

  // 13. Budget Expenses (Total = $33,450 against $38,000 confirmed => $4,550 remaining, 88% utilization)
  await prisma.budgetItem.createMany({
    data: [
      {
        eventId: mainEvent.id,
        title: "Halcyon Atrium 48-hour venue lease",
        category: "VENUE",
        amount: 11500,
        type: "EXPENSE",
        vendor: "Halcyon Innovation Center",
        notes: "Includes high-density Wi-Fi & backup power.",
        incurredAt: hoursFromNow(-240),
        recordedById: organizer.id,
      },
      {
        eventId: mainEvent.id,
        title: "Catering — 4 meals & snacks (180 attendees)",
        category: "FOOD",
        amount: 7650,
        type: "EXPENSE",
        vendor: "Olive & Grain Catering",
        notes: "Dietary-tagged meal boxes synced with QR coupons.",
        incurredAt: hoursFromNow(-72),
        recordedById: organizer.id,
      },
      {
        eventId: mainEvent.id,
        title: "Track prizes & grand winner grants",
        category: "PRIZES",
        amount: 9000,
        type: "EXPENSE",
        vendor: "Meridian Treasury",
        notes: "$4k overall + $1.25k per track winner.",
        incurredAt: hoursFromNow(-48),
        recordedById: organizer.id,
      },
      {
        eventId: mainEvent.id,
        title: "Organic cotton tees, lanyards & stickers",
        category: "SWAG",
        amount: 3400,
        type: "EXPENSE",
        vendor: "PrintCraft Co.",
        notes: "200 kits delivered to registration desk.",
        incurredAt: hoursFromNow(-120),
        recordedById: organizer.id,
      },
      {
        eventId: mainEvent.id,
        title: "Stage AV, wireless mics & signage printing",
        category: "LOGISTICS",
        amount: 1900,
        type: "EXPENSE",
        vendor: "ClearTone Events",
        notes: "Table markers A-01 through C-12 included.",
        incurredAt: hoursFromNow(-36),
        recordedById: organizer.id,
      },
    ],
  });

  console.log("Seed completed successfully!");
  console.log("Demo accounts (password: HackOps2026!):");
  console.log("  Organizer:   organizer@hackops.dev");
  console.log("  Participant: participant@hackops.dev");
  console.log("  Mentor:      mentor@hackops.dev");
  console.log("  Judge:       judge@hackops.dev");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
