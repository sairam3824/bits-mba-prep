import type { Company, InterviewExperience, Question, Recommendation, Resource, UserRoleRow } from '../types';

/* Sample data for local testing. Edit freely — use "Reset local data" in the footer to reload it. */

const logo = (domain: string) => `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;

export const seedCompanies: Company[] = [
  { id: 'c1', name: 'MiQ', sector: 'AdTech / Analytics', logo: logo('miqdigital.com'), description: 'Programmatic media partner.', roles: ['Data Analyst', 'Analytics Consultant'] },
  { id: 'c2', name: 'HSBC', sector: 'Banking', logo: logo('hsbc.com'), description: 'Global bank.', roles: ['Risk Analyst'] },
  { id: 'c3', name: "Moody's", sector: 'Finance', logo: logo('moodys.com'), description: 'Credit ratings & analytics.', roles: ['Financial Analyst'] },
  { id: 'c4', name: 'Accenture', sector: 'Consulting', logo: logo('accenture.com'), description: 'Professional services.', roles: ['Business Analyst'] },
  { id: 'c5', name: 'Amazon', sector: 'E-commerce / Tech', logo: logo('amazon.com'), description: 'E-commerce and cloud.', roles: ['Business Analyst', 'Product Manager'] },
  { id: 'c6', name: 'Google', sector: 'Technology', logo: logo('google.com'), description: 'Search and cloud.', roles: ['Product Analyst'] },
  { id: 'c7', name: 'Deloitte', sector: 'Consulting', logo: logo('deloitte.com'), description: 'Audit and consulting.', roles: ['Consultant'] },
  { id: 'c8', name: 'Abbott', sector: 'Healthcare', logo: logo('abbott.com'), description: 'Healthcare products.', roles: ['Data Science Intern'] },
];

const q = (
  id: string, companyId: string, companyName: string, text: string, topic: string, difficulty: string,
  role: string, askedInBITS: boolean, idealApproach = '',
): Question => ({ id, companyId, companyName, text, topic, difficulty, role, askedInBITS, idealApproach, frequency: 0, domain: 'General' });

export const seedQuestions: Question[] = [
  q('q1', 'c1', 'MiQ', 'Write a SQL query to find the second-highest salary in each department.', 'SQL', 'Medium', 'Data Analyst', true,
    'Use DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) and filter rank = 2. Mention ties and NULL handling.'),
  q('q2', 'c1', 'MiQ', 'How would you measure the success of a programmatic ad campaign?', 'Analytics', 'Medium', 'Analytics Consultant', true,
    'Start with the campaign goal (awareness vs. conversion), pick primary KPIs (CTR, CPA, ROAS, viewability), then discuss attribution and incrementality testing.'),
  q('q3', 'c2', 'HSBC', 'Explain the difference between VaR and Expected Shortfall.', 'Finance', 'Hard', 'Risk Analyst', false,
    'VaR gives a loss threshold at a confidence level; ES averages losses beyond it, so it captures tail risk and is sub-additive.'),
  q('q4', 'c3', "Moody's", 'Walk me through the three financial statements and how they link.', 'Finance', 'Easy', 'Financial Analyst', true),
  q('q5', 'c4', 'Accenture', 'Tell me about a time you handled a conflict in a team project.', 'Behavioral', 'Easy', 'Business Analyst', true,
    'STAR method: Situation, Task, Action, Result. Quantify the outcome and say what you learned.'),
  q('q6', 'c5', 'Amazon', 'Orders dropped 10% week over week. How do you investigate?', 'Analytics', 'Hard', 'Business Analyst', false,
    'Check data quality first, then segment by geography, platform, category and funnel stage; separate internal causes (pricing, outages) from external ones (seasonality, competitors).'),
  q('q7', 'c5', 'Amazon', 'Design a metric to evaluate Prime membership health.', 'Product Management', 'Medium', 'Product Manager', false),
  q('q8', 'c6', 'Google', 'Estimate the number of YouTube videos uploaded in India per day.', 'Consulting', 'Medium', 'Product Analyst', false,
    'Top-down: internet users → YouTube users → share of creators → upload frequency. State assumptions and sanity-check the result.'),
  q('q9', 'c7', 'Deloitte', 'A retail client has declining margins. Structure the problem.', 'Consulting', 'Medium', 'Consultant', true),
  q('q10', 'c8', 'Abbott', 'What is the difference between a list and a tuple in Python? When would you use each?', 'Python', 'Easy', 'Data Science Intern', true),
  q('q11', 'c8', 'Abbott', 'Explain overfitting and how you would detect and prevent it.', 'Data Science', 'Medium', 'Data Science Intern', true),
];

export const seedResources: Resource[] = [
  { id: 'r1', title: 'SQLBolt Interactive Lessons', url: 'https://sqlbolt.com/', description: 'Short interactive SQL exercises from SELECT basics to joins and aggregates.', category: 'SQL', source: 'SQLBolt', duration: 'Self-paced' },
  { id: 'r2', title: 'Kaggle Learn: Python', url: 'https://www.kaggle.com/learn/python', description: 'Free hands-on Python micro-course for data work.', category: 'Python', source: 'Kaggle', duration: '5 hours' },
  { id: 'r3', title: 'Kaggle Learn: Pandas', url: 'https://www.kaggle.com/learn/pandas', description: 'Data manipulation with pandas DataFrames.', category: 'Data Analytics', source: 'Kaggle', duration: '4 hours' },
  { id: 'r4', title: 'Mode SQL Tutorial', url: 'https://mode.com/sql-tutorial/', description: 'SQL for data analysis, including window functions.', category: 'SQL', source: 'Mode', duration: 'Self-paced' },
  { id: 'r5', title: 'Khan Academy: Statistics & Probability', url: 'https://www.khanacademy.org/math/statistics-probability', description: 'Foundations of statistics and probability.', category: 'Data Analytics', source: 'Khan Academy', duration: 'Self-paced' },
];

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toLocaleDateString();

export const seedRecommendations: Recommendation[] = [
  { id: 'rec1', facultyName: 'Prof. Sample (Python)', date: daysAgo(3), title: 'Advanced Pandas Techniques', url: 'https://pandas.pydata.org/docs/user_guide/index.html', description: 'Work through groupby, merge and MultiIndex chapters of the pandas user guide.', subject: 'Python', goal: 'Master complex data manipulation', expectedLearning: 'Reshape, join and aggregate messy datasets confidently.', remarks: 'Focus on MultiIndex.', timeToComplete: '2 Hours' },
  { id: 'rec2', facultyName: 'Prof. Sample (Stats)', date: daysAgo(10), title: 'Hypothesis Testing Practice Set', description: 'Ten problems on t-tests, chi-square and A/B testing.', subject: 'Introduction to Statistics', goal: 'Choose the right test for a business question', expectedLearning: 'Formulate hypotheses, compute p-values and explain results to stakeholders.', timeToComplete: '1 week' },
];

export const seedExperiences: InterviewExperience[] = [
  {
    id: 'x1', companyId: 'c1', companyName: 'MiQ', studentName: 'Test Student', role: 'Data Analyst', date: daysAgo(20),
    difficulty: 'Medium', outcome: 'Offer', term: 'Summer Internship', status: 'approved', contributorId: 'local-contributor',
    overallExperience: 'Be very comfortable with SQL window functions and be able to explain one analytics project end to end.',
    questions: [],
    roundsSnapshot: [
      { id: '1', type: 'Online Test', difficulty: 'Medium', duration: '60 mins', description: 'Aptitude plus 3 SQL questions.', questions: [{ text: 'Find the top 3 products by revenue in each region.' }] },
      { id: '2', type: 'Technical', difficulty: 'Medium', duration: '45 mins', description: 'Deep dive on my internship project, then a case.', questions: [{ text: 'How would you detect fraudulent ad clicks?' }] },
      { id: '3', type: 'HR', difficulty: 'Easy', duration: '20 mins', questions: [{ text: 'Why MiQ and why analytics?' }] },
    ],
  },
  {
    id: 'x2', companyId: 'c5', companyName: 'Amazon', studentName: 'Anonymous', role: 'Business Analyst', date: daysAgo(5),
    difficulty: 'Hard', outcome: 'Waitlisted', term: 'Final Placement', status: 'pending', contributorId: 'local-contributor',
    overallExperience: 'Prepare Leadership Principles stories.',
    questions: [],
    roundsSnapshot: [
      { id: '1', type: 'Case Study', difficulty: 'Hard', duration: '45 mins', questions: [{ text: 'Orders dropped 10% WoW — diagnose.' }] },
    ],
  },
];

const ts = new Date().toISOString();
export const seedUsers: UserRoleRow[] = [
  { id: 'local-admin', email: 'admin@test.local', role: 'admin', auth_provider: 'local', full_name: 'Test Admin', created_at: ts },
  { id: 'local-faculty', email: 'faculty@test.local', role: 'faculty', auth_provider: 'local', full_name: 'Test Faculty', created_at: ts },
  { id: 'local-contributor', email: 'contributor@test.local', role: 'contributor', auth_provider: 'local', full_name: 'Test Contributor', created_at: ts },
  { id: 'local-student', email: 'student@test.local', role: 'student', auth_provider: 'local', full_name: 'Test Student', created_at: ts },
];
