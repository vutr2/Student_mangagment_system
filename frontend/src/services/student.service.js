export async function getStudents(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`/api/students/list?${query}`);
  if (!res.ok) throw new Error('Failed to fetch students');
  return res.json();
}
