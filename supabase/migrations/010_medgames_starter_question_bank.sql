-- HOLOS MedGames Phase 8.1: starter questions for the server-authoritative match engine.
-- Additive and idempotent. Does not modify existing student data or tables.
insert into public.medgames_questions (id, subject, prompt, options, correct_option, explanation, active)
values
('a1000000-0000-4000-8000-000000000001','Anatomy','Which bone forms the forehead?','["Parietal","Frontal","Temporal","Occipital"]'::jsonb,1,'The frontal bone forms the forehead and contributes to the roof of the orbits.',true),
('a1000000-0000-4000-8000-000000000002','Physiology','What is the normal pacemaker of the heart?','["AV node","Bundle of His","SA node","Purkinje fibres"]'::jsonb,2,'The sinoatrial (SA) node normally initiates the cardiac impulse.',true),
('a1000000-0000-4000-8000-000000000003','Biochemistry','Which molecule is the immediate energy currency of the cell?','["DNA","ATP","RNA","Glucose"]'::jsonb,1,'ATP transfers usable chemical energy for many cellular processes.',true),
('a1000000-0000-4000-8000-000000000004','Microbiology','Which structure is found in bacterial cells but not in human cells?','["Ribosome","Cell membrane","Peptidoglycan cell wall","Cytoplasm"]'::jsonb,2,'Most bacteria have a peptidoglycan cell wall; human cells do not.',true),
('a1000000-0000-4000-8000-000000000005','Pathology','What does the term oedema describe?','["Tissue swelling from excess fluid","Low blood glucose","Reduced bone density","Increased red cell count"]'::jsonb,0,'Oedema is the abnormal accumulation of fluid in interstitial tissues.',true)
on conflict (id) do nothing;
