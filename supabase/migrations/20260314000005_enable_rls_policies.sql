-- Migration 5: Row Level Security auf ALLEN Tabellen

-- USERS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON users FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
CREATE POLICY "Users can insert own profile" ON users FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "Users can update own profile" ON users FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "Users can delete own profile" ON users FOR DELETE TO authenticated USING ((SELECT auth.uid()) = id);

-- MEALS
ALTER TABLE meals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own meals" ON meals FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can insert own meals" ON meals FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can update own meals" ON meals FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can delete own meals" ON meals FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- WELL_BEING
ALTER TABLE well_being ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own wellbeing" ON well_being FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can insert own wellbeing" ON well_being FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can update own wellbeing" ON well_being FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can delete own wellbeing" ON well_being FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- RECOMMENDATIONS
ALTER TABLE recommendations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own recommendations" ON recommendations FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can insert own recommendations" ON recommendations FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can delete own recommendations" ON recommendations FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);
