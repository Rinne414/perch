import { CaptureField } from '../components/CaptureField'
import { LooseFocus } from '../components/Focus'
import { DueRoutineList, ScheduleList, TaskList, UpcomingList, WaitingList, type ListProps } from './TodayLists'
import { DoneToday } from './TodaySections'

function Empty(): React.JSX.Element {
  return (
    <div className="mw-empty">
      <p>今天沒有排事情。</p>
      <p className="faint">上面打一行就會排進今天；隨手記裡的事也可以排過來。</p>
    </div>
  )
}

/**
 * The person's own work, and what comes from elsewhere: mixed in one column, side by side on a wide
 * window. main.css does both with one tree, so resizing never closes an editor that is open.
 */
export function TodayTab(props: ListProps): React.JSX.Element {
  const { payload } = props
  const { view, attention, focus } = payload
  const beside = view.schedule.length + attention.length + view.routines.filter((r) => r.isDue).length
  const nothing = beside + view.today.length + view.upcoming.length === 0

  return (
    <div className="today-cols">
      <div className="today-col">
        <header className="ph">
          <h1>今天</h1>
        </header>
        <CaptureField
          id="main-capture-today"
          target="today"
          dayStartHour={payload.dayStartHour}
          placeholder="記點什麼… 寫了日期就是截止日，例：週五 交報告（沒寫日期就排今天）"
        />
        <LooseFocus focus={focus} today={view.today} />
        <TaskList {...props} />
        <UpcomingList {...props} />
        {(nothing || view.doneToday.length > 0) && (
          <div className="today-end">
            {nothing && <Empty />}
            <DoneToday items={view.doneToday} />
          </div>
        )}
      </div>
      <div className="today-col">
        <ScheduleList {...props} />
        <WaitingList {...props} />
        <DueRoutineList {...props} />
      </div>
    </div>
  )
}
