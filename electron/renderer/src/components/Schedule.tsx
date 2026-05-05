import type { Task } from "../../../shared/types";

interface ScheduleProps {
  tasks: Task[];
  onCompleteTask: (taskId: string) => void;
}

export function Schedule({ tasks, onCompleteTask }: ScheduleProps) {
  const pending = tasks.filter((t) => !t.completedAt);
  const completed = tasks.filter((t) => t.completedAt);

  return (
    <div className="schedule">
      <h3>待办</h3>
      {pending.length === 0 && <p className="empty">暂无任务</p>}
      {pending.map((task) => (
        <div key={task.id} className="task-item">
          <span className="task-title">{task.title}</span>
          {task.deadline && (
            <span className="task-deadline">
              {new Date(task.deadline).toLocaleDateString("zh-CN")}
            </span>
          )}
          <button
            className="task-complete-btn"
            onClick={() => onCompleteTask(task.id)}
          >
            完成
          </button>
        </div>
      ))}
      {completed.length > 0 && (
        <>
          <h3>已完成</h3>
          {completed.map((task) => (
            <div key={task.id} className="task-item completed">
              <span className="task-title">{task.title}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
