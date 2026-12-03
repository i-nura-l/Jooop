-- Demo data for local development and the survey browsing page.
-- Runs as postgres (supabase db reset). Acts as the service role so workflow functions accept it.
select set_config('request.jwt.claims', '{"role":"service_role"}', false), set_config('request.jwt.claim.role', 'service_role', false);

insert into orderers (id, org_name, kind, contact_name, verified) values
  ('00000000-0000-4000-8000-000000000001', 'Demo NGO (seed)', 'ngo', 'Seed', true),
  ('00000000-0000-4000-8000-000000000002', 'Demo University (seed)', 'university', 'Seed', true);

insert into surveys (id, orderer_id, title, description, language, est_minutes, questions, targeting, quotas,
                     target_completes, price_per_complete_som, reward_per_complete_som, payout_mode, payout_config, ends_at)
values
(
  '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001',
  'Public transport in Bishkek and Osh',
  'How you get around the city, what you pay, and what would make buses and marshrutkas better.',
  'ky+ru', 8,
  '[
    {"id":"q1","type":"single","required":true,
     "text":{"en":"How often do you take a bus or marshrutka?","ru":"Как часто вы ездите на автобусе или маршрутке?","ky":"Автобус же маршруткага канчалык көп отурасыз?"},
     "options":[{"id":"daily","text":{"en":"Daily","ru":"Каждый день","ky":"Күн сайын"}},
                {"id":"weekly","text":{"en":"A few times a week","ru":"Несколько раз в неделю","ky":"Жумасына бир нече жолу"}},
                {"id":"rarely","text":{"en":"Rarely","ru":"Редко","ky":"Сейрек"}},
                {"id":"never","text":{"en":"Never","ru":"Никогда","ky":"Эч качан"}}]},
    {"id":"q2","type":"scale","required":true,"min":1,"max":5,
     "text":{"en":"How satisfied are you with public transport?","ru":"Насколько вы довольны общественным транспортом?","ky":"Коомдук транспортко канчалык ыраазысыз?"}},
    {"id":"q3","type":"multi","required":true,
     "text":{"en":"What bothers you most? (choose up to 3)","ru":"Что вас больше всего не устраивает? (до 3)","ky":"Эмне көбүрөөк тынчсыздандырат? (3кө чейин)"},
     "options":[{"id":"crowded","text":{"en":"Crowded","ru":"Переполнено","ky":"Адам көп"}},
                {"id":"wait","text":{"en":"Long waits","ru":"Долго ждать","ky":"Узак күтүү"}},
                {"id":"price","text":{"en":"Price","ru":"Цена","ky":"Баасы"}},
                {"id":"safety","text":{"en":"Safety","ru":"Безопасность","ky":"Коопсуздук"}},
                {"id":"routes","text":{"en":"Routes","ru":"Маршруты","ky":"Каттамдар"}}]},
    {"id":"q4","type":"single","required":true,
     "text":{"en":"To show you are reading, please choose \"Blue\".","ru":"Чтобы показать, что вы читаете, выберите «Синий».","ky":"Окуп жатканыңызды көрсөтүү үчүн «Көк» тандаңыз."},
     "options":[{"id":"red","text":{"en":"Red","ru":"Красный","ky":"Кызыл"}},{"id":"blue","text":{"en":"Blue","ru":"Синий","ky":"Көк"}},{"id":"green","text":{"en":"Green","ru":"Зелёный","ky":"Жашыл"}}],
     "attention_check":{"expected":"blue"}},
    {"id":"q5","type":"text","required":false,
     "text":{"en":"One thing you would change first?","ru":"Что бы вы изменили в первую очередь?","ky":"Биринчи кезекте эмнени өзгөртмөк элеңиз?"}}
  ]',
  '{"age_min":18,"age_max":65,"regions":["bishkek","osh_city","chui","osh"]}',
  '[{"name":"women","filter":{"genders":["female"]},"target":100},{"name":"men","filter":{"genders":["male"]},"target":100}]',
  200, 260, 60, 'fixed_per_valid', '{}', now() + interval '21 days'
),
(
  '10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001',
  'Mobile banking habits',
  'Which apps you use to pay and send money, and what you trust.',
  'ru', 12,
  '[
    {"id":"q1","type":"multi","required":true,"text":{"en":"Which apps do you use to pay?","ru":"Какими приложениями вы платите?","ky":"Кайсы тиркемелер менен төлөйсүз?"},
     "options":[{"id":"mbank","text":"MBank"},{"id":"odengi","text":"O!Dengi"},{"id":"optima","text":"Optima24"},{"id":"bakai","text":"Bakai24"},{"id":"other","text":{"en":"Other","ru":"Другое","ky":"Башка"}}]},
    {"id":"q2","type":"scale","required":true,"min":1,"max":5,"text":{"en":"How much do you trust mobile banking?","ru":"Насколько вы доверяете мобильному банкингу?","ky":"Мобилдик банкингге канчалык ишенесиз?"}},
    {"id":"q3","type":"text","required":true,"text":{"en":"What stopped you from using a banking app at least once?","ru":"Что хотя бы раз мешало вам пользоваться банковским приложением?","ky":"Банк тиркемесин колдонууга эмне тоскоол болгон?"}}
  ]',
  '{"age_min":18,"age_max":55}',
  '[]',
  150, 340, 90, 'best_answers', '{"base_share":0.7,"top_fraction":0.1}', now() + interval '14 days'
),
(
  '10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002',
  'Student life and part-time work',
  'A short thesis survey for students about jobs, income and study time.',
  'ky+ru', 5,
  '[
    {"id":"q1","type":"single","required":true,"text":{"en":"Do you work while studying?","ru":"Вы работаете во время учёбы?","ky":"Окуп жатып иштейсизби?"},
     "options":[{"id":"yes_full","text":{"en":"Yes, full-time","ru":"Да, полный день","ky":"Ооба, толук күн"}},{"id":"yes_part","text":{"en":"Yes, part-time","ru":"Да, частично","ky":"Ооба, жарым күн"}},{"id":"no","text":{"en":"No","ru":"Нет","ky":"Жок"}}]},
    {"id":"q2","type":"number","required":true,"min":0,"max":80,"text":{"en":"Hours of paid work per week","ru":"Часов оплачиваемой работы в неделю","ky":"Жумасына акы төлөнүүчү иш сааты"}}
  ]',
  '{"age_min":17,"age_max":30,"occupations":["student"]}',
  '[]',
  120, 180, 40, 'random_draw', '{"base_share":0.5,"winner_every":20}', now() + interval '10 days'
);

-- Fund, approve and launch each demo survey through the real workflow.
do $$
declare s record; d uuid;
begin
  for s in select id, orderer_id from surveys loop
    insert into escrow_deposits (survey_id, orderer_id, amount_som, method, external_ref)
    values (s.id, s.orderer_id, survey_required_escrow(s.id), 'bank_transfer', 'SEED') returning id into d;
    perform confirm_deposit(d);
    perform submit_for_moderation(s.id);
    perform record_moderation(s.id, 'human', 'seed', 'approved', '[]', 'demo data');
    perform launch_survey(s.id);
  end loop;
end $$;
