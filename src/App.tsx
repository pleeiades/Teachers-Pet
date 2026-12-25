import { PageTitle } from './app/Page.tsx'
import { ErrorBoundary } from './app/ErrorBoundary.tsx'
import { parseRoute, useHash, type Route } from './app/router.ts'
import { Shell } from './app/Shell.tsx'
import { BackupPage } from './backup/BackupPage.tsx'
import { FeedbackPage } from './feedback/FeedbackPage.tsx'
import { Home } from './home/Home.tsx'
import { PrivacyPage } from './privacy/PrivacyPage.tsx'
import { StudentPage } from './student/StudentPage.tsx'
import { ItemPage } from './tools/ItemPage.tsx'
import { ToolPage } from './tools/ToolPage.tsx'

export function App() {
  const hash = useHash()
  const route = parseRoute(hash)
  if (route.page === 'student') {
    return (
      <ErrorBoundary>
        <StudentPage key={hash} tool={route.tool} id={route.id} />
      </ErrorBoundary>
    )
  }
  return (
    <ErrorBoundary>
      <Shell route={route}>
        <ErrorBoundary key={hash}>
          <CurrentPage route={route} />
        </ErrorBoundary>
      </Shell>
    </ErrorBoundary>
  )
}

function CurrentPage({ route }: { route: Exclude<Route, { page: 'student' }> }) {
  switch (route.page) {
    case 'home':
      return <Home />
    case 'backup':
      return <BackupPage />
    case 'feedback':
      return <FeedbackPage />
    case 'privacy':
      return <PrivacyPage />
    case 'whiteboard':
      return <route.screen.Page />
    case 'tool':
      return route.tool.Page ? <route.tool.Page /> : <ToolPage tool={route.tool} />
    case 'item': {
      const Screen = route.tool.screens?.[route.id]
      return Screen ? <Screen /> : <ItemPage tool={route.tool} id={route.id} />
    }
    case 'missing':
      return (
        <>
          <PageTitle tab="Page not found | Teacher’s Pet">There’s no page at this address</PageTitle>
          <a href="#/" className="button button-main mt-6">
            Go to the home page
          </a>
        </>
      )
  }
}
