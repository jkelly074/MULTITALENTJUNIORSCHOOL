/* Offline-friendly fallback content.
   The live site reads from the backend API; these copies keep the pages useful
   when the site is opened without the Node server running. */
window.FALLBACK = {
  news: [
    {
      id: 'fallback-music',
      title: 'Our choir and dancers shine at the Iganga District Music Festival',
      category: 'Arts & Culture',
      summary:
        "Forty-two learners represented Multitalent at this year's district festival, returning home with two first-place trophies and a standing ovation.",
      body: [
        'The Multitalent Junior School Iganga music troupe delivered a memorable performance at the Iganga District Music Festival, earning first place in both the traditional dance and junior choir categories.',
        'Prepared by our music teacher, Mr. Moses Waiswa, the choir opened with a stirring arrangement of a Busoga folk song before moving into an original composition written by the learners themselves.',
        'Head Teacher Mrs. Sarah Nabirye praised the children for their discipline and teamwork. "Talent is a seed. Our work is to water it with practice, confidence and encouragement."',
        'The school will represent Iganga at the regional festival in Jinja next term. Parents are warmly invited to the send-off assembly on the last Friday of the term.'
      ],
      image: '/assets/gallery/music.svg',
      author: 'School Office',
      publishedAt: '2026-11-21',
      featured: true,
      readMinutes: 2
    },
    {
      id: 'fallback-science',
      title: 'Term Two opens with a brand-new science laboratory',
      category: 'Academics',
      summary:
        'Hands-on experiments, safe storage and room for every learner: our refurbished science laboratory is ready for the new term.',
      body: [
        'Learning science from a textbook is good. Learning it with your own hands is better. That is the idea behind our newly refurbished science laboratory, officially opened at the start of Term Two.',
        'The laboratory now has twelve workstations, running water, proper chemical storage and a demonstration bench. Every Primary Four to Primary Seven class has a timetabled practical lesson each week.',
        'The project was made possible by the school development fund together with contributions from parents during last term\'s Science Fair.',
        '"Our children ask wonderful questions," said Mr. Daniel Kigenyi, Head of Science. "Now they have a place where they can test their ideas safely and discover answers for themselves."'
      ],
      image: '/assets/gallery/science.svg',
      author: 'School Office',
      publishedAt: '2026-10-30',
      featured: false,
      readMinutes: 2
    },
    {
      id: 'fallback-sports',
      title: 'Sports day 2026: effort, teamwork and plenty of cheering',
      category: 'Sports',
      summary:
        'Blue House lifted the overall trophy after a full day of athletics, football, netball and relay races.',
      body: [
        'The annual Multitalent Sports Day brought together learners, parents, teachers and old scholars for a joyful celebration of movement and teamwork.',
        'Blue House lifted the overall trophy with 186 points, followed by Green House with 174 and Yellow House with 168.',
        'Beyond the medals, the day showcased the values we work on all year: trying your best, congratulating your opponent and picking a friend up after a fall.',
        'Thank you to the games teachers, the parent volunteers who helped with refreshments, and the local clinic team who kept everyone safe.'
      ],
      image: '/assets/gallery/sports.svg',
      author: 'Sports Department',
      publishedAt: '2026-09-27',
      featured: false,
      readMinutes: 2
    },
    {
      id: 'fallback-reading',
      title: 'Reading for pleasure: a new library corner in every classroom',
      category: 'Academics',
      summary:
        'From picture books to chapter books, every classroom now has a welcoming reading corner stocked with titles children choose themselves.',
      body: [
        'Walk into any Multitalent classroom and you will find a new favourite spot: a bright, cushioned reading corner filled with books.',
        'Each classroom now has between forty and sixty books, rotated every half term from the school library. Older learners act as reading buddies for the younger classes.',
        '"Children are choosing to read during break time," said Mrs. Grace Amuge, our literacy coordinator. "That is the sign we were hoping for."',
        'Families can support the project by donating gently used children\'s books at the school office or by joining the Saturday morning reading club.'
      ],
      image: '/assets/gallery/reading.svg',
      author: 'Literacy Department',
      publishedAt: '2026-10-12',
      featured: false,
      readMinutes: 2
    }
  ],
  events: [
    {
      id: 'e1',
      title: 'End of Term Three & Prize Giving Day',
      date: '2026-12-11',
      time: '8:30 am – 1:00 pm',
      location: 'School grounds'
    },
    {
      id: 'e2',
      title: 'Term One opens',
      date: '2027-02-01',
      time: '7:30 am',
      location: 'All classes'
    },
    {
      id: 'e3',
      title: 'Open Day & Science Fair',
      date: '2027-02-20',
      time: '9:00 am – 2:00 pm',
      location: 'Science lab & main hall'
    },
    {
      id: 'e4',
      title: 'Inter-house Sports Gala',
      date: '2027-03-13',
      time: '8:00 am – 4:00 pm',
      location: 'Iganga playground'
    },
    {
      id: 'e5',
      title: 'Easter Concert',
      date: '2027-04-02',
      time: '4:00 pm – 6:00 pm',
      location: 'School hall'
    }
  ],
  gallery: [
    { id: 'f1', title: 'A morning in Lower Primary', category: 'Learning', image: '/assets/gallery/learning.svg' },
    { id: 'f2', title: 'Story time in the library', category: 'Learning', image: '/assets/gallery/reading.svg' },
    { id: 'f3', title: 'Hands-on science', category: 'Learning', image: '/assets/gallery/science.svg' },
    { id: 'f4', title: 'Coding club', category: 'Learning', image: '/assets/gallery/ict.svg' },
    { id: 'f5', title: 'Sports day champions', category: 'Sports', image: '/assets/gallery/sports.svg' },
    { id: 'f6', title: 'Music festival rehearsals', category: 'Arts', image: '/assets/gallery/music.svg' },
    { id: 'f7', title: 'Art and craft afternoon', category: 'Arts', image: '/assets/gallery/art.svg' },
    { id: 'f8', title: 'Graduation day', category: 'Arts', image: '/assets/gallery/graduation.svg' },
    { id: 'f9', title: 'Our green campus', category: 'Campus', image: '/assets/gallery/campus.svg' },
    { id: 'f10', title: 'The school garden project', category: 'Campus', image: '/assets/gallery/garden.svg' }
  ]
};
