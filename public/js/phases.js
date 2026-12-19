// What the body is doing in each phase. Checked against the MSD Manual and Cleveland Clinic.

export const SOURCES = [
  ['MSD Manual: Menstrual cycle', 'https://www.msdmanuals.com/home/women-s-health-issues/biology-of-the-female-reproductive-system/menstrual-cycle'],
  ['Cleveland Clinic: Luteal phase', 'https://my.clevelandclinic.org/health/articles/24417-luteal-phase'],
];

export const PHASES = {
  period: {
    name: 'Your period',
    short: 'Your uterus is shedding the lining it built last cycle. Estrogen and progesterone are at their lowest.',
    more: 'Low hormone levels signal the top layers of the lining to shed. At the same time, your brain slightly raises follicle-stimulating hormone (FSH), which starts a new set of follicles growing. Bleeding usually lasts 4 to 8 days.',
  },
  follicles: {
    name: 'Follicles growing',
    short: 'Follicles in your ovaries are growing, each holding an egg. Rising estrogen is rebuilding your uterine lining.',
    more: 'FSH wakes up 3 to 30 follicles. Later, one of them takes the lead and starts making estrogen, while the rest break down. This stretch of the cycle changes length more than any other.',
  },
  ready: {
    name: 'Getting ready to ovulate',
    short: 'One follicle has taken the lead, and estrogen is near its peak. Your body is getting ready to release an egg.',
    more: 'Rising estrogen is what sets off the luteinizing hormone (LH) surge. The egg comes out about 10 to 12 hours after LH starts climbing, and urine tests can pick up the surge.',
  },
  ovulation: {
    name: 'Ovulation',
    short: 'Around today, one of your ovaries is likely releasing an egg. This is an estimate based on your cycles.',
    more: 'The LH surge makes the leading follicle bulge and break open. Some people get a dull ache low on one side. The ovaries don’t alternate, and which one releases an egg appears random.',
  },
  egg: {
    name: 'Egg in the fallopian tube',
    short: 'The egg is traveling through a fallopian tube toward your uterus. It can be fertilized for only about 12 hours after it’s released.',
    more: 'The follicle left behind becomes the corpus luteum, and it puts out more and more progesterone.',
  },
  progesterone: {
    name: 'Progesterone rising',
    short: 'Progesterone is climbing, keeping your uterine lining thick and ready in case of pregnancy.',
    more: 'During this stretch, progesterone thickens both the lining and cervical mucus, and it nudges your resting temperature up until your period comes. Estrogen also stays high for most of it.',
  },
  falling: {
    name: 'Hormones falling',
    short: 'Without a pregnancy, estrogen and progesterone start to fall. Your next period is getting close.',
    more: 'If no pregnancy happens, the corpus luteum breaks down after about 14 days. That drop in estrogen and progesterone starts the next cycle. Some people notice bloating, tender breasts or mood changes in these days.',
  },
};
