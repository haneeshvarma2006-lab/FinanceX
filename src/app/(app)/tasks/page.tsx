import type { Metadata } from 'next';
import { CheckSquare } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { paginate, paginationSchema, searchSchema, sortSchema } from '@/lib/query';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { PageHeader } from '@/components/ui/money';
import * as repo from '@/modules/productivity/repository';
import { TASK_SORT_COLUMNS } from '@/modules/productivity/repository';
import { currentInstant } from '@/lib/clock';
import { dayIn } from '@/lib/dates';
import { AddTaskForm, StatusFilter, TaskFilters, TaskList } from './views';
import { Pagination } from '@/components/ui/pagination';
import { TasksTabs } from './tabs';

export const metadata: Metadata = { title: 'Tasks' };

const taskSort = sortSchema(TASK_SORT_COLUMNS, 'createdAt');

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const params = await searchParams;

  // Read once, outside the component tree, and handed to the client list so
  // the server and hydrating client agree on what is overdue.
  const renderedAt = currentInstant();

  // Every query parameter is parsed, bounded and allow-listed before it can
  // reach a query builder.
  const pagination = paginationSchema.parse(params);
  const { q } = searchSchema.parse(params);
  const { sort } = taskSort.parse(params);
  // Newest first, but soonest, most urgent or A to Z for the rest.
  const direction = sort === 'createdAt' ? ('desc' as const) : ('asc' as const);

  const showDone = params.status === 'done';
  const status = showDone ? ['done'] : ['todo', 'doing'];

  const filter = {
    status,
    search: q,
    sort,
    direction,
    projectId: typeof params.project === 'string' ? params.project : undefined,
  };

  const [items, total, projects, goals] = await Promise.all([
    repo.listTasks(user.id, {
      ...filter,
      limit: pagination.pageSize,
      offset: (pagination.page - 1) * pagination.pageSize,
    }),
    repo.countTasks(user.id, filter),
    repo.listProjects(user.id),
    repo.listGoals(user.id, 'active'),
  ]);

  const page = paginate(items, total, pagination);
  const projectName = new Map(projects.map((p) => [p.id, p.name]));
  const goalName = new Map(goals.map((g) => [g.id, g.title]));
  const filtered = Boolean(q || params.project);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Tasks" description="What you've decided to do, and when." />

      <div className="-mt-2 max-sm:-mb-3">
        <TasksTabs />
      </div>

      <Card>
        <CardBody className="border-b border-border-subtle pt-4 pb-2 has-[details[open]]:pb-5">
          <AddTaskForm
            projects={projects}
            goals={goals.map((g) => ({ id: g.id, title: g.title }))}
          />
        </CardBody>

        <CardHeader
          title={showDone ? 'Completed' : 'Open tasks'}
          description={`${total} ${total === 1 ? 'task' : 'tasks'}`}
          action={<StatusFilter />}
        />

        {/* Nothing to search or sort in an empty list. */}
        {(total > 0 || filtered) && (
          <CardBody className="border-b border-border-subtle pt-1 pb-4">
            <TaskFilters projects={projects} />
          </CardBody>
        )}

        <CardBody className="p-0 sm:p-0">
          {page.items.length === 0 ? (
            filtered ? (
              <EmptyState
                title="Nothing matches"
                description="No task matches these filters. Try a different search, or clear the filters."
              />
            ) : showDone ? (
              <EmptyState
                title="Nothing completed yet"
                description="Tasks you finish will be listed here, so you can see what a week actually contained."
              />
            ) : (
              <EmptyState
                icon={<CheckSquare aria-hidden className="size-5" />}
                title="No open tasks"
                description="Add the one thing you most want to get done today. Everything else can wait until it exists."
              />
            )
          ) : (
            <TaskList
              tasks={page.items}
              projectName={projectName}
              goalName={goalName}
              showDone={showDone}
              renderedAt={renderedAt}
              today={dayIn(new Date(renderedAt), user.timezone)}
              timeZone={user.timezone}
            />
          )}
        </CardBody>

        {page.totalPages > 1 && (
          <CardBody className="border-t border-border-subtle pt-4">
            <Pagination page={page} />
          </CardBody>
        )}
      </Card>
    </div>
  );
}
