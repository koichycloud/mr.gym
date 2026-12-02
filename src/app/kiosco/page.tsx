import KioscoClient from './KioscoClient'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata = {
  title: 'Kiosco - Mr Gym',
  description: 'Punto de acceso autónomo de Mr. Gym',
}

export default function KioscoPage() {
  const serverDeploymentId =
    process.env.VERCEL_DEPLOYMENT_ID ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    'local'

  return <KioscoClient serverDeploymentId={serverDeploymentId} />
}
