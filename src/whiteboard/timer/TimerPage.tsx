import { useLiveQuery } from 'dexie-react-hooks'
import { getSetting } from '../../storage/db.ts'
import { WhiteboardFrame } from '../WhiteboardFrame.tsx'
import { FIRST_CHOICES, useTimer } from './running.ts'
import { TimerSetup } from './TimerSetup.tsx'
import { TimerView } from './TimerView.tsx'
import './timer.css'

export function TimerPage() {
  const timer = useTimer()
  // If the choices can't be read, a timer is still wanted.
  const saved = useLiveQuery(() => getSetting('timer').catch(() => null))
  return (
    <WhiteboardFrame title="Visual timer">
      {timer ? <TimerView timer={timer} /> : saved !== undefined && <TimerSetup first={{ ...FIRST_CHOICES, ...saved }} />}
    </WhiteboardFrame>
  )
}
