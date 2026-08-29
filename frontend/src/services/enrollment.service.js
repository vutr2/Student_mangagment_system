export async function transferStudent(data) {
  const res = await fetch('/api/enrollments/transfer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Transfer failed');
  return res.json();
}

export async function getEnrollmentHistory(studentId) {
  const res = await fetch(`/api/enrollments/history?studentId=${studentId}`);
  if (!res.ok) throw new Error('Failed to fetch history');
  return res.json();
}
