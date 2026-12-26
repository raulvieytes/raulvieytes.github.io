# frozen_string_literal: true
# Builds the site into a temp dir and checks what Jekyll does not complain about.
# Usage: bundle exec ruby script/check.rb        (stdlib only; exit 1 on ERROR)
require "cgi"
require "date"
require "tmpdir"
require "uri"
require "yaml"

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
  # strict_front_matter: without it a YAML error in a post is only a log line and the exit code is 0
  built = system({ "JEKYLL_ENV" => "production", "LC_ALL" => "en_US.UTF-8" }, "bundle", "exec", "jekyll", "build",
                 "--quiet", "--strict_front_matter", "-d", out)
  abort "ERROR: the build failed; the reason is the first line above that is not a \"from …\" line" unless built

  files = Dir.glob("#{out}/**/*").select { |f| File.file?(f) }.to_h { |f| [norm.(f.delete_prefix(out)), f] }
  html = files.select { |url, _| url.end_with?(".html") }
              .transform_values { |f| File.read(f).gsub(/<!--.*?-->/m, "") }
  ids = html.transform_values { |h| h.scan(/\s(?:id|name)\s*=\s*["']([^"']+)["']/).flatten }

  # A Tailwind error leaves an empty stylesheet and exit code 0
  errors << "styles.css is empty: Tailwind failed" unless File.size?("#{out}/assets/css/styles.css")

  check = lambda do |page, raw, anchors|
    ref = raw.strip.sub(OWN, "")
    ref = "/" if ref.empty? && !raw.strip.empty?
    next errors << "#{page}: empty href/src (a story without image?)" if ref.empty?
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
    refs.map { |r| CGI.unescapeHTML(r) }.uniq.each { |r| check.(page, r, true) }
    css_urls.(CGI.unescapeHTML(text)).uniq.each { |r| check.(page, r, false) }
  end
  files.each { |url, f| css_urls.(File.read(f)).uniq.each { |r| check.(url, r, false) } if url.end_with?(".css") }

  Dir.glob("_posts/**/*").select { |f| File.file?(f) }.each do |f|
    post = norm.(f)
    next if File.basename(post).start_with?(".") || post.end_with?("desktop.ini")

    y, m, d, slug = File.basename(post).match(/\A(\d{4})-(\d\d)-(\d\d)-(.+)\.\w+\z/)&.captures
    next errors << "#{post}: skipped, the name is not YYYY-MM-DD-slug.md" unless slug

    front = YAML.safe_load(File.read(f)[/\A---\s*\n(.*?)^---\s*$/m, 1].to_s, permitted_classes: [Date, Time]) || {}
    %w[title image layout].each { |k| errors << "#{post}: no #{k}" if front[k].to_s.strip.empty? }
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

  # Pictures without measures make the page jump while loading
  photos = YAML.safe_load(File.read("_data/imagenes.yaml"))
  used = books.map { |b| b["tapa"] } + Dir.glob("_posts/*.md").map { |f| File.read(f)[/^image: *["']?(.+?)["']?\s*$/, 1] }
  used.compact.uniq.reject { |p| photos[p] }.each { |p| warnings << "#{p}: not in imagenes.yaml, run script/imagenes.mjs" }
end

warnings.each { |w| puts "WARN  #{w}" }
errors.each { |e| puts "ERROR #{e}" }
puts "#{errors.size} error(s), #{warnings.size} warning(s)"
exit 1 if errors.any?
