-- Real squads for the newly promoted clubs (replaces made-up players). Estimated: rating, potential, style attributes, value, wage, contract, exact position, nationality.
begin;
insert into data_sources (id, name, url, as_of, notes) values (5, 'API-Football squads (newly promoted clubs)', 'https://www.api-football.com', current_date, 'Real player names, ages and position groups from API-Football squads. Exact position, nationality, contract, value, wage, rating, potential and style attributes are SquadCraft estimates.') on conflict (id) do nothing;
-- LL-MAL Málaga: 33 real players (estimated ratings)
delete from players where club_id = 'LL-MAL' and source_id = 4;
insert into players (tm_id,name,pos,sub_position,age,nationality,contract_until,market_value_m,est_rating,est_potential,press,passing,pace,physical,est_wage_k,tm_slug,club_id,source_id) values
(-46843,'Alfonso Herrero','GK','Goalkeeper',31,'Unknown',2030,3.6,73,73,26,75,69,70,24,'','LL-MAL',5),
(-344746,'Carlos López','GK','Goalkeeper',21,'Unknown',2029,3.9,68,74,67,66,74,79,13,'','LL-MAL',5),
(-286594,'Andrés Céspedes','GK','Goalkeeper',21,'Unknown',2030,5.8,70,78,34,73,42,89,17,'','LL-MAL',5),
(-185096,'Puga','CB','Centre-Back',25,'Unknown',2031,10.8,76,78,56,70,81,79,34,'','LL-MAL',5),
(-14470,'Einar Galilea','CB','Centre-Back',31,'Unknown',2029,5,75,75,65,64,49,56,31,'','LL-MAL',5),
(-56670,'Álex Pastor','FB','Full-Back',26,'Unknown',2031,10.8,76,78,62,56,60,79,34,'','LL-MAL',5),
(-184407,'José Salinas','FB','Full-Back',25,'Unknown',2029,5.7,72,73,52,64,72,44,22,'','LL-MAL',5),
(-316115,'Ángel Recio','CB','Centre-Back',22,'Unknown',2030,7.8,74,82,73,48,71,57,27,'','LL-MAL',5),
(-185234,'Diego Murillo','CB','Centre-Back',24,'Unknown',2030,4.8,71,74,64,47,55,63,19,'','LL-MAL',5),
(-47478,'Fernando Calero','FB','Full-Back',30,'Unknown',2028,1,65,65,45,64,96,75,9,'','LL-MAL',5),
(-394372,'Izan Merino','FB','Full-Back',19,'Unknown',2027,1.4,63,69,74,66,73,47,7,'','LL-MAL',5),
(-2039,'Juan Berrocal','CB','Centre-Back',26,'Unknown',2031,4.8,71,73,44,55,85,85,19,'','LL-MAL',5),
(-551403,'Rafita','CB','Centre-Back',20,'Unknown',2030,2.3,65,70,76,53,53,89,9,'','LL-MAL',5),
(-669867,'Miguel Santaella','FB','Full-Back',21,'Unknown',2030,7,71,80,87,43,72,84,19,'','LL-MAL',5),
(-431921,'Adam Aznou Ben Cheikh','FB','Full-Back',19,'Unknown',2028,2.2,63,76,72,43,61,67,7,'','LL-MAL',5),
(-15797,'J. Cajuste','CM','Central Midfield',26,'Unknown',2028,3,68,70,88,52,69,85,13,'','LL-MAL',5),
(-129056,'Ramón Enríquez','DM','Defensive Midfield',24,'Unknown',2029,7.8,74,75,45,60,51,52,27,'','LL-MAL',5),
(-162034,'Carlos Dotor','AM','Attacking Midfield',24,'Unknown',2029,2.5,67,68,49,78,56,37,12,'','LL-MAL',5),
(-190253,'David Larrubia','CM','Central Midfield',23,'Unknown',2031,6.7,73,87,50,81,80,43,24,'','LL-MAL',5),
(-335221,'Rafa Rodríguez','AM','Attacking Midfield',22,'Unknown',2029,7.8,74,85,47,88,92,70,27,'','LL-MAL',5),
(-104949,'Pablo Martínez','DM','Defensive Midfield',27,'Unknown',2030,2.9,69,71,80,65,66,59,15,'','LL-MAL',5),
(-337523,'Dani Lorenzo','CM','Central Midfield',22,'Unknown',2028,4.1,70,80,53,57,90,52,17,'','LL-MAL',5),
(-669868,'Joseph Otunenche','CM','Central Midfield',21,'Unknown',2031,4.8,68,80,66,94,48,85,13,'','LL-MAL',5),
(-444451,'A. Ochoa','DM','Defensive Midfield',18,'Unknown',2031,1.1,60,67,63,58,62,90,5,'','LL-MAL',5),
(-296695,'H. Abaida','W','Winger',23,'Unknown',2029,6.7,73,81,55,66,72,51,24,'','LL-MAL',5),
(-376401,'Chupe','ST','Centre-Forward',21,'Unknown',2029,3.7,67,76,83,70,82,69,12,'','LL-MAL',5),
(-60,'Joaquín Muñoz','W','Winger',26,'Unknown',2028,10.8,76,76,72,74,67,68,34,'','LL-MAL',5),
(-104903,'Eneko Jauregi','ST','Centre-Forward',29,'Unknown',2028,2.5,68,68,62,62,58,69,13,'','LL-MAL',5),
(-185202,'Juan Cruz','W','Winger',25,'Unknown',2029,9.2,75,76,87,64,77,76,31,'','LL-MAL',5),
(-386850,'Adrián Niño Heredia','ST','Centre-Forward',21,'Unknown',2027,1.4,62,73,76,56,54,93,7,'','LL-MAL',5),
(-182602,'Julen Lobete','W','Winger',25,'Unknown',2030,1.3,63,63,71,73,96,60,7,'','LL-MAL',5),
(-670695,'J. Fernandez','W','Winger',19,'Unknown',2028,3.5,66,79,75,58,85,79,11,'','LL-MAL',5),
(-671614,'Juan Fernandez','ST','Centre-Forward',19,'Unknown',2030,1.4,61,69,76,78,78,67,6,'','LL-MAL',5);
update clubs set has_real_squad = true where id = 'LL-MAL';
commit;
