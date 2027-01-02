import AuthForm from '../../components/AuthForm';

export const metadata = { title: 'Log in', description: 'Log in to your RAFA Associates account.' };

export default async function LoginPage({searchParams}) {
  return <AuthForm mode="login" adminLogin={(await searchParams).destination === "admin"}/>;
}
