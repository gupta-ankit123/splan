import { NewPathForm } from '@/components/NewPathForm';

export default function NewPathPage() {
  return (
    <>
      <h1>New learning path</h1>
      <p className="muted">Name it, set a goal and when you can study. You can change all of this later.</p>
      <div className="card" style={{ marginTop: 16 }}>
        <NewPathForm />
      </div>
    </>
  );
}
