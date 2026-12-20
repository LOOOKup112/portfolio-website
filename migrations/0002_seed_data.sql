-- Initial content. Everything here is editable from the admin dashboard.

INSERT INTO website_settings (key, value) VALUES
 ('site_name','Alex Morgan'),
 ('site_tagline','Full-stack developer & designer'),
 ('owner_name','Alex Morgan'),
 ('owner_title','Full-stack Developer'),
 ('logo_url',''),
 ('favicon_url',''),
 ('profile_photo',''),
 ('accent_color','#0f766e'),
 ('accent_color_dark','#2dd4bf'),
 ('meta_description','Portfolio and blog of Alex Morgan, a full-stack developer building fast, accessible web applications.'),
 ('og_image',''),
 ('allow_indexing','1'),
 ('email','hello@example.com'),
 ('social_github','https://github.com/'),
 ('social_linkedin','https://www.linkedin.com/'),
 ('social_twitter',''),
 ('social_instagram',''),
 ('social_youtube',''),
 ('social_facebook',''),
 ('footer_text','Built with Cloudflare Pages, D1 and R2.'),
 ('turnstile_site_key','');

INSERT INTO pages (slug, title, kind, content, is_published) VALUES
 ('home','Home','system','{"eyebrow":"Available for new projects","headline":"I design and build fast, accessible web applications.","intro":"Hi, I am Alex, a full-stack developer who turns complicated ideas into simple, reliable products. Edit this text from Admin → Pages.","cta_primary_label":"View my work","cta_primary_url":"/portfolio","cta_secondary_label":"Get in touch","cta_secondary_url":"/contact","cta_title":"Let us build something great together","cta_text":"Have a project in mind or just want to say hello? My inbox is always open."}',1),
 ('about','About','system','{"heading":"About me","body":"I am a developer with a passion for clean interfaces and dependable back ends. I care about performance, accessibility and the small details that make software pleasant to use.\n\nOutside of work I write about what I learn, contribute to open source and explore new technology.","stats":[{"value":"8+","label":"Years of experience"},{"value":"40+","label":"Projects shipped"},{"value":"12","label":"Happy clients"}]}',1),
 ('skills','Skills','system','{"heading":"Skills & technologies","groups":[{"name":"Frontend","items":"HTML, CSS, JavaScript, TypeScript, React, Accessibility"},{"name":"Backend","items":"Node.js, Cloudflare Workers, REST APIs, SQL, SQLite"},{"name":"Tooling","items":"Git, GitHub Actions, Figma, Testing, CI/CD"}]}',1),
 ('experience','Experience','system','{"heading":"Professional experience","items":[{"role":"Senior Full-stack Developer","company":"Example Studio","period":"2021 – Present","description":"Lead development of customer-facing web applications and mentor a team of four developers."},{"role":"Web Developer","company":"Sample Agency","period":"2017 – 2021","description":"Built marketing sites and internal tools for clients across e-commerce, health and education."}]}',1),
 ('education','Education','system','{"heading":"Education","items":[{"degree":"B.Sc. Computer Science","school":"Example University","period":"2013 – 2017","description":"Focused on software engineering and human-computer interaction."}]}',1),
 ('contact','Contact','system','{"heading":"Let us talk","intro":"Fill in the form and I will get back to you as soon as I can, usually within two working days.","email":"hello@example.com","phone":"","location":"Remote, worldwide","availability":"Open to freelance and full-time opportunities"}',1);

INSERT INTO blog_categories (name, slug, description) VALUES
 ('General','general','Notes and announcements'),
 ('Development','development','Programming, tools and techniques'),
 ('Design','design','Interface and visual design');

INSERT INTO blog_tags (name, slug) VALUES ('Welcome','welcome'), ('Cloudflare','cloudflare');

INSERT INTO blog_posts (title, slug, excerpt, content_html, category_id, status, is_featured, seo_title, seo_description, author_name, reading_minutes, published_at)
VALUES (
 'Welcome to my new website',
 'welcome-to-my-new-website',
 'A quick tour of this site, how it is built and what you can expect to read here.',
 '<p>Welcome! This website is powered by Cloudflare Pages, a D1 database and a custom admin dashboard.</p><h2>What you will find here</h2><ul><li>Case studies from my portfolio</li><li>Tutorials and development notes</li><li>Thoughts on design and tooling</li></ul><p>You can delete or edit this post from <strong>Admin → Blog Posts</strong>.</p><pre><code class="language-js">console.log(&quot;Hello, world!&quot;);</code></pre>',
 1, 'published', 1, 'Welcome to my new website', 'A quick tour of this site and what to expect.', 'Alex Morgan', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'));

INSERT INTO blog_post_tags (post_id, tag_id) SELECT p.id, t.id FROM blog_posts p, blog_tags t WHERE p.slug='welcome-to-my-new-website' AND t.slug IN ('welcome','cloudflare');

INSERT INTO portfolio_projects (title, slug, summary, description_html, category, technologies, github_url, live_url, is_featured, is_published, sort_order)
VALUES (
 'Sample Project',
 'sample-project',
 'A placeholder project that shows how portfolio cards look. Replace it with your own work.',
 '<p>Describe the problem, your role, the approach and the result. You can use <strong>formatting</strong>, lists and images.</p><ul><li>Responsive design</li><li>Fast, accessible UI</li></ul>',
 'Web App', '["JavaScript","Cloudflare Workers","D1"]', 'https://github.com/', '', 1, 1, 1);
