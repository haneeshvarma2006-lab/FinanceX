-- Change-log triggers.
--
-- Written here rather than in the repositories because a repository can forget
-- and a trigger cannot be bypassed. A missed delete is the one failure mode
-- that makes offline sync resurrect data, so completeness is enforced by the
-- database. SQLite has no trigger functions, hence one per table and event.
CREATE TRIGGER tasks_log_insert AFTER INSERT ON tasks BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'tasks', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER tasks_log_update AFTER UPDATE ON tasks BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'tasks', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER tasks_log_delete AFTER DELETE ON tasks BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'tasks', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER projects_log_insert AFTER INSERT ON projects BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'projects', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER projects_log_update AFTER UPDATE ON projects BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'projects', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER projects_log_delete AFTER DELETE ON projects BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'projects', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER habits_log_insert AFTER INSERT ON habits BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'habits', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER habits_log_update AFTER UPDATE ON habits BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'habits', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER habits_log_delete AFTER DELETE ON habits BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'habits', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER habit_entries_log_insert AFTER INSERT ON habit_entries BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'habit_entries', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER habit_entries_log_update AFTER UPDATE ON habit_entries BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'habit_entries', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER habit_entries_log_delete AFTER DELETE ON habit_entries BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'habit_entries', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER goals_log_insert AFTER INSERT ON goals BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'goals', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER goals_log_update AFTER UPDATE ON goals BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'goals', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER goals_log_delete AFTER DELETE ON goals BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'goals', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER goal_checkpoints_log_insert AFTER INSERT ON goal_checkpoints BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'goal_checkpoints', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER goal_checkpoints_log_update AFTER UPDATE ON goal_checkpoints BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'goal_checkpoints', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER goal_checkpoints_log_delete AFTER DELETE ON goal_checkpoints BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'goal_checkpoints', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER focus_sessions_log_insert AFTER INSERT ON focus_sessions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'focus_sessions', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER focus_sessions_log_update AFTER UPDATE ON focus_sessions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'focus_sessions', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER focus_sessions_log_delete AFTER DELETE ON focus_sessions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'focus_sessions', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER accounts_log_insert AFTER INSERT ON accounts BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'accounts', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER accounts_log_update AFTER UPDATE ON accounts BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'accounts', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER accounts_log_delete AFTER DELETE ON accounts BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'accounts', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER categories_log_insert AFTER INSERT ON categories BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'categories', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER categories_log_update AFTER UPDATE ON categories BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'categories', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER categories_log_delete AFTER DELETE ON categories BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'categories', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER transactions_log_insert AFTER INSERT ON transactions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'transactions', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER transactions_log_update AFTER UPDATE ON transactions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'transactions', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER transactions_log_delete AFTER DELETE ON transactions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'transactions', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER budgets_log_insert AFTER INSERT ON budgets BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'budgets', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER budgets_log_update AFTER UPDATE ON budgets BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'budgets', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER budgets_log_delete AFTER DELETE ON budgets BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'budgets', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER subscriptions_log_insert AFTER INSERT ON subscriptions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'subscriptions', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER subscriptions_log_update AFTER UPDATE ON subscriptions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'subscriptions', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER subscriptions_log_delete AFTER DELETE ON subscriptions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'subscriptions', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER trades_log_insert AFTER INSERT ON trades BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'trades', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER trades_log_update AFTER UPDATE ON trades BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'trades', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER trades_log_delete AFTER DELETE ON trades BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'trades', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER trade_executions_log_insert AFTER INSERT ON trade_executions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'trade_executions', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER trade_executions_log_update AFTER UPDATE ON trade_executions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'trade_executions', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER trade_executions_log_delete AFTER DELETE ON trade_executions BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'trade_executions', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER trade_notes_log_insert AFTER INSERT ON trade_notes BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'trade_notes', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER trade_notes_log_update AFTER UPDATE ON trade_notes BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'trade_notes', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER trade_notes_log_delete AFTER DELETE ON trade_notes BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'trade_notes', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER trading_accounts_log_insert AFTER INSERT ON trading_accounts BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'trading_accounts', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER trading_accounts_log_update AFTER UPDATE ON trading_accounts BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'trading_accounts', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER trading_accounts_log_delete AFTER DELETE ON trading_accounts BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'trading_accounts', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER strategies_log_insert AFTER INSERT ON strategies BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'strategies', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER strategies_log_update AFTER UPDATE ON strategies BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'strategies', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER strategies_log_delete AFTER DELETE ON strategies BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'strategies', old.id, 'deleted');
END;
--> statement-breakpoint
CREATE TRIGGER automation_rules_log_insert AFTER INSERT ON automation_rules BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'automation_rules', new.id, 'created');
END;
--> statement-breakpoint
CREATE TRIGGER automation_rules_log_update AFTER UPDATE ON automation_rules BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (new.user_id, 'automation_rules', new.id, 'updated');
END;
--> statement-breakpoint
CREATE TRIGGER automation_rules_log_delete AFTER DELETE ON automation_rules BEGIN
  INSERT INTO change_log (user_id, entity_type, entity_id, op) VALUES (old.user_id, 'automation_rules', old.id, 'deleted');
END;
