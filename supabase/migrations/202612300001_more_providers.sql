-- Common Bangladeshi wallets and spending categories for the redesigned app.
insert into public.wallet_providers(code,name_en,name_bn,kind) values
 ('upay','Upay','উপায়','mobile'),('dbbl','Dutch-Bangla Bank','ডাচ-বাংলা ব্যাংক','bank')
 on conflict(code) do nothing;
insert into public.category_templates(code,kind,name_en,name_bn) values
 ('rent','expense','Rent','বাসা ভাড়া'),('shopping','expense','Shopping','কেনাকাটা'),
 ('education','expense','Education','পড়াশোনা')
 on conflict(code) do nothing;
