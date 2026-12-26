# frozen_string_literal: true
# Only free material: every picture, font and script says where it comes from in _data/origenes.yaml,
# and no page loads anything from another site. script/check.rb runs it, and jekyll.yml before publishing.
# Usage: ruby script/licencias.rb <built site>        (stdlib only; exit 1 on ERROR)
require "yaml"

PENDING = "A confirmar"

def licencias(out)
  errors = []
  origins = YAML.safe_load(File.read("_data/origenes.yaml"))
  # Books and the site's own styles are not listed; copies belong to their original
  names = Dir.glob("assets/**/*").select { |f| File.file?(f) }.map { |f| f.delete_prefix("assets/").unicode_normalize(:nfc) }
             .reject { |f| f.match?(%r{\A(?:pdf/|css/|img/(?:chicas|compartir)/|fonts/LICENCIA-)}) }
  names.each do |f|
    next if origins.any? { |k, v| File.fnmatch(k, f) && !v.to_s.strip.empty? }

    errors << "assets/#{f}: no origin. Only free material: write where it comes from and its licence in _data/origenes.yaml, or remove it"
  end
  origins.each_key { |k| errors << "origenes.yaml: no file for \"#{k}\", remove the line" if names.none? { |f| File.fnmatch(k, f) } }

  outside = %r{\A\s*(?:https?:)?//(?!raulvieytes\.github\.io/)}i
  Dir.glob("#{out}/**/*.{html,css}").each do |f|
    text = File.read(f, encoding: "UTF-8").gsub(/<!--.*?-->/m, "")
    refs = [/url\(\s*["']?([^"')\s]+)/, /@import\s+["']([^"']+)/].flat_map { |r| text.scan(r).flatten }
    text.scan(/<(?:img|script|iframe|video|audio|source|embed|link)\b[^>]*>/im).each do |tag|
      next if tag.match?(/\A<link/i) && !tag.match?(/\brel=["'][^"']*(?:stylesheet|icon|preload|preconnect|manifest)/i)

      refs.concat(tag.scan(/\s(?:src|href|poster)\s*=\s*["']([^"']+)/i).flatten)
      refs.concat(tag.scan(/\ssrcset\s*=\s*["']([^"']+)/i).flatten.flat_map { |s| s.split(/,\s+/) })
    end
    refs.grep(outside).uniq.each { |r| errors << "#{f.delete_prefix(out)}: loads #{r} from another site. Bring it into assets/ if its licence is free" }
  end
  [errors, origins.select { |_, v| v.to_s.start_with?(PENDING) }.keys]
end

if $PROGRAM_NAME == __FILE__
  errors, = licencias(ARGV.fetch(0))
  errors.each { |e| puts "ERROR #{e}" }
  puts "licences: #{errors.size} error(s)"
  exit 1 if errors.any?
end
