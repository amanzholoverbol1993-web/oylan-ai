-- Rollback for Migration 003: removes ONLY tables introduced by 003
-- Қолданыстағы 001/002 кестелеріне тимейді!

DROP TABLE IF EXISTS class_members;
DROP TABLE IF EXISTS teacher_classes;
DROP TABLE IF EXISTS mistake_history;
DROP TABLE IF EXISTS topic_mastery;
DROP TABLE IF EXISTS hint_events;
DROP TABLE IF EXISTS problem_attempts;
DROP TABLE IF EXISTS learning_sessions;
DROP TABLE IF EXISTS learning_profiles;
