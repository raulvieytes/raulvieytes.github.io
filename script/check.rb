# frozen_string_literal: true
# Builds the site into a temp dir and checks what Jekyll does not complain about.
# Usage: bundle exec ruby script/check.rb        (stdlib only; exit 1 on ERROR)
require "cgi"
require "date"
require "tmpdir"
require "uri"
require "yaml"
require_relative "licencias"

Encoding.default_external = Encoding::UTF_8
ROOT = File.expand_path("..", __dir__)
# Absolute URLs that point back to this repo or site: checked as local paths
OWN = %r{\Ahttps?://(?:raw\.githubusercontent\.com/raulvieytes/raulvieytes\.github\.io/(?:refs/heads/)?main|raulvieytes\.github\.io)(?=/|\z)}
errors = []
warnings = []

# Exact-case, NFC names: macOS would accept Foto.jpg for foto.jpg, GitHub Pages does not
norm = ->(s) { s.dup.force_encoding("UTF-8").scrub.unicode_normalize(:nfc) }
css_urls = ->(s) { s.scan(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^'")\s]+))\s*\)/).map { |m| m.compact.first } }

Dir.chdir(ROOT)
Dir.mktmpdir do |out|
  built = system({ "JEKYLL_ENV" => "production", "LC_ALL" => "en_US.UTF-8" }, "bundle", "exec", "jekyll", "build",
                 "--quiet", "-d", out)
  abort "ERROR: the build failed; the reason is the first line above that is not a \"from …\" line" unless built

  files = Dir.glob("#{out}/**/*").select { |f| File.file?(f) }.to_h { |f| [norm.(f.delete_prefix(out)), f] }
  html = files.select { |url, _| url.end_with?(".html") }
              .transform_values { |f| File.read(f).gsub(/<!--.*?-->/m, "") }
  ids = html.transform_values { |h| h.scan(/\s(?:id|name)\s*=\s*["']([^"']+)["']/).flatten }

  # An empty stylesheet would publish the site without styles
  errors << "styles.css is empty: Tailwind failed" unless File.size?("#{out}/assets/css/styles.css")

  check = lambda do |page, raw, anchors|
    ref = raw.strip.sub(OWN, "")
    ref = "/" if ref.empty? && !raw.strip.empty?
    next errors << "#{page}: empty href/src (a story without image, or a background missing in fondos.yaml?)" if ref.empty?
    next warnings << "#{page}: link to \"#\"" if ref == "#" && anchors
    next if ref.match?(%r{\A(?:[a-z][a-z0-9+.-]*:|//)}i)

    path, anchor = ref.split("#", 2)
    path = norm.(URI::DEFAULT_PARSER.unescape(path.to_s.sub(/\?.*/m, "")))
    path = path.empty? ? page : File.expand_path(path, File.dirname(page)) + (path.match?(%r{[^/]/\z}) ? "/" : "")
    # GitHub Pages: /x serves x, x.html or x/index.html; /x/ serves only x/index.html
    tries = path.end_with?("/") ? ["#{path}index.html"] : [path, "#{path}.html", "#{path}/index.html"]
    found = tries.find { |t| files[t] }
    if found.nil?
      errors << "#{page}: not found #{ref}"
    elsif anchors && !anchor.to_s.empty? && anchor != "top" && ids[found]
      name = norm.(URI::DEFAULT_PARSER.unescape(anchor))
      errors << "#{page}: no id \"#{name}\" in #{found}" unless ids[found].include?(name)
    end
  end

  html.each do |page, text|
    text = text.gsub(%r{(<script\b[^>]*>).*?</script>}mi, '\1')
    refs = text.scan(/\s(?:href|src|poster)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i).map { |m| m.compact.first }
    text.scan(/\ssrcset\s*=\s*(?:"([^"]*)"|'([^']*)')/i).each do |m|
      refs.concat(m.compact.first.split(/,\s+/).map { |c| c.strip.sub(/\s+[\d.]+[wx]\z/, "") })
    end
    # Preview of shared links (_includes/compartir.html): every page but the 404 and the redirects
    unless page == "/404.html" || text.include?('http-equiv="refresh"')
      metas = text.scan(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/).to_h
      wanted = %w[og:title og:type og:url og:image og:image:alt twitter:card]
      wanted += %w[description og:description] unless page == "/linktree.html"
      wanted.each { |k| errors << "#{page}: no #{k} for shared links" if metas[k].to_s.strip.empty? }
      errors << "#{page}: no canonical" unless text.include?('<link rel="canonical"')
      image = metas["og:image"].to_s
      errors << "#{page}: no picture for shared links (#{File.basename(image)}), run node script/revisar.mjs" unless image.empty? || files[norm.(image.sub(OWN, ""))]
    end
    refs.map { |r| CGI.unescapeHTML(r) }.uniq.each { |r| check.(page, r, true) }
    css_urls.(CGI.unescapeHTML(text)).uniq.each { |r| check.(page, r, false) }
  end
  files.each { |url, f| css_urls.(File.read(f)).uniq.each { |r| check.(url, r, false) } if url.end_with?(".css") }

  Dir.glob("_posts/**/*").select { |f| File.file?(f) }.each do |f|
    post = norm.(f)
    next if File.basename(post).start_with?(".")

    y, m, d, slug = File.basename(post).match(/\A(\d{4})-(\d\d)-(\d\d)-(.+)\.\w+\z/)&.captures
    next errors << "#{post}: skipped, the name is not YYYY-MM-DD-slug.md" unless slug

    front = YAML.safe_load(File.read(f)[/\A---\s*\n(.*?)^---\s*$/m, 1].to_s, permitted_classes: [Date, Time]) || {}
    %w[title image].each { |k| errors << "#{post}: no #{k}" if front[k].to_s.strip.empty? }
    next if front["published"] == false || front["permalink"] || front["date"]

    errors << "#{post}: not published (future date?)" unless files["/#{y}/#{m}/#{d}/#{slug}.html"]
  end

  # _data/books.yaml feeds the list on / and the previous/next links of each book page
  books = YAML.safe_load(File.read("_data/books.yaml"))
  books.each do |b|
    %w[titulo tapa resena].each { |k| errors << "books.yaml: #{b['titulo'] || 'a book'} has no #{k}" if b[k].to_s.strip.empty? }
    next warnings << "books.yaml: \"#{b['titulo']}\" has no url, shown as \"Próximamente\"" unless b["url"]

    page = html["#{b['url']}index.html"]
    errors << "books.yaml: the page #{b['url']} does not include libro-nav.html" if page && !page.include?('class="libro-nav"')
  end

  # Each chapter of an index opens its reading page (_capitulos/) or, if it has none, its PDF
  front = ->(f) { YAML.safe_load(File.read(f)[/\A---\s*\n(.*?)^---\s*$/m, 1].to_s) || {} }
  chapters = Dir.glob("_capitulos/*/*.html").to_h { |f| [f, front.(f)] }
  by_pdf = chapters.group_by { |_, c| c.values_at("libro", "pdf") }
  by_pdf.each { |k, fs| errors << "#{fs.map(&:first).join(', ')}: same chapter twice (#{k.join('/')})" if fs.size > 1 }
  indexed = []
  Dir.glob("_libros/*.html").map { |f| [f, front.(f)] }.each do |file, book|
    missing = %w[title permalink carpeta indice].select { |k| book[k].to_s.empty? }
    next errors << "#{file}: no #{missing.join(', ')}" if missing.any?

    entry = books.find { |b| b["url"] == book["permalink"] }
    next errors << "#{file}: #{book['permalink']} is not the url of any book in books.yaml" unless entry
    errors << "#{file}: its title is \"#{book['title']}\", in books.yaml \"#{entry['titulo']}\"" if entry["titulo"] != book["title"]

    book["indice"].flat_map { |part| part["capitulos"] }.each do |c|
      next warnings << "#{file}: \"#{c['titulo']}\" has no pdf" unless c["pdf"]

      indexed << key = [book["carpeta"], c["pdf"]]
      errors << "#{file}: no assets/pdf/#{key.join('/')}" unless files["/assets/pdf/#{norm.(key.join('/'))}"]
      path, chapter = by_pdf[key]&.first
      next warnings << "#{file}: \"#{c['titulo']}\" has no reading page, opens its PDF" unless path

      url = chapter["permalink"].to_s
      errors << "#{path}: permalink is not #{book['permalink']}…/" unless url.match?(%r{\A#{Regexp.escape(book['permalink'])}[a-z0-9-]+/\z})
      page = html["#{url}index.html"]
      next errors << "#{path}: not published at #{url}" unless page

      errors << "#{path}: no text" if File.read(path).sub(/\A---.*?^---$/m, "").gsub(/<[^>]+>|\s/, "").empty?
      errors << "#{path}: the page has no link to its PDF" unless page.include?(%(href="/assets/pdf/#{key.join('/')}"))
      errors << "#{file}: does not link to #{url}" unless html["#{book['permalink']}index.html"].to_s.include?(%(href="#{url}"))
      warnings << "#{path}: a picture without alt" if File.read(path).match?(/imagen\.html [^%]*alt=""/)
    end
  end
  (by_pdf.keys - indexed).each { |k| errors << "_capitulos: #{k.join('/')} is not in the index of any book" }

  # Only free material
  unlicensed, pending = licencias(out)
  errors.concat(unlicensed)
  warnings << "origenes.yaml: #{pending.size} origins to confirm with the author" if pending.any?

  # Pictures without measures make the page jump while loading
  photos = YAML.safe_load(File.read("_data/imagenes.yaml"))
  used = books.map { |b| b["tapa"] } + chapters.keys.flat_map { |f| File.read(f).scan(/imagen\.html src="([^"]+)"/).flatten } + Dir.glob("{*.html,about.md,_layouts/*.html,_libros/*.html}").flat_map { |f| File.read(f).scan(/imagen\.html src="([^"]+)"/).flatten } + Dir.glob("_posts/*.md").map { |f| File.read(f)[/^image: *["']?(.+?)["']?\s*$/, 1] }
  used.compact.uniq.reject { |p| photos[p] }.each { |p| warnings << "#{p}: not in imagenes.yaml, run node script/revisar.mjs" }
  soft = YAML.safe_load(File.read("_data/fondos.yaml"))
  Dir.glob("_libros/*.html").each { |f| b = front.(f); warnings << "#{f}: its background is not in fondos.yaml, run node script/revisar.mjs" if b["fondo_imagen"] && !soft[b["carpeta"]] }
end

warnings.each { |w| puts "WARN  #{w}" }
errors.each { |e| puts "ERROR #{e}" }
puts "#{errors.size} error(s), #{warnings.size} warning(s)"
exit 1 if errors.any?
