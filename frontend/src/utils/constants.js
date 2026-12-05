const pretty = (value) => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ')

export const label = (value) => (value ? pretty(value) : '')

export const EXPERIENCE_LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']
export const AVAILABILITY = ['AVAILABLE', 'BUSY', 'UNAVAILABLE']
export const DIFFICULTIES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']
export const COLLAB_TYPES = ['INDIVIDUAL', 'GROUP']
export const ACADEMIC_YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate']

export const ASSISTANCE_TYPES = [
  ['TECHNICAL_GUIDANCE', 'Technical guidance'],
  ['DEBUGGING', 'Debugging'],
  ['PROJECT_DEVELOPMENT', 'Project development'],
  ['LEARNING_NEW_TECHNOLOGY', 'Learning a new technology'],
  ['RESEARCH_ASSISTANCE', 'Research assistance'],
  ['UI_UX_ASSISTANCE', 'UI/UX assistance'],
  ['TEAM_FORMATION', 'Team formation'],
  ['GENERAL_MENTORING', 'General mentoring'],
]
export const assistanceLabel = (value) => ASSISTANCE_TYPES.find(([v]) => v === value)?.[1] || label(value)

export const RESOURCE_TYPES = [
  ['LINK', 'Reference link'],
  ['GITHUB', 'GitHub repository'],
  ['DOCUMENT', 'Documentation'],
  ['FILE', 'Uploaded file'],
  ['UPDATE', 'Progress update'],
]

/** Suggestions for the tag inputs. Students can still type any skill they like. */
export const SKILL_SUGGESTIONS = [
  'React', 'JavaScript', 'TypeScript', 'Node.js', 'HTML', 'CSS', 'Tailwind CSS', 'Next.js', 'Java', 'Spring Boot',
  'MongoDB', 'MySQL', 'PostgreSQL', 'REST APIs', 'Python', 'Django', 'Flask', 'Pandas', 'NumPy', 'scikit-learn',
  'TensorFlow', 'PyTorch', 'Machine Learning', 'Deep Learning', 'NLP', 'Computer Vision', 'Data Analysis', 'SQL',
  'Android', 'Kotlin', 'Flutter', 'Firebase', 'Docker', 'AWS', 'Git', 'Linux', 'Cybersecurity', 'Networking',
  'Blockchain', 'Solidity', 'Figma', 'UI/UX Design', 'Prototyping', 'User Research', 'Arduino', 'IoT', 'MQTT',
  'C++', 'C', 'Data Structures', 'Algorithms', 'Embedded Systems', 'Content Writing', 'Marketing', 'Research',
]

export const COMMON_DEPARTMENTS = [
  'Computer Science', 'Information Technology', 'Electronics and Communication', 'Electrical Engineering',
  'Mechanical Engineering', 'Civil Engineering', 'Design', 'Management', 'Mathematics', 'Physics',
]

export const REPORT_REASONS = ['Spam', 'Inappropriate content', 'Harassment', 'Misleading information', 'Other']
