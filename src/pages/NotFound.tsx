import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'

export function NotFound() {
  const { mode = 'demo' } = useParams()
  return (
    <div className="max-w-prose">
      <h1 className="text-xl">This page does not exist</h1>
      <p className="mt-1 mb-4 text-ink-2">The address may be mistyped.</p>
      <Button asChild>
        <Link to={`/${mode}`}>Go to Investigate</Link>
      </Button>
    </div>
  )
}

export function RouteError() {
  return (
    <div className="max-w-prose p-1" role="alert">
      <h1 className="text-xl">This page could not be displayed</h1>
      <p className="mt-1 mb-4 text-ink-2">
        The dashboard hit a problem while showing this data. The saved investigation is not affected.
      </p>
      <Button onClick={() => location.reload()}>Reload</Button>
    </div>
  )
}
