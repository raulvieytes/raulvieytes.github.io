source "https://rubygems.org"

gem "jekyll", "~> 4.4"
gem "bigdecimal" # Jekyll 4 la necesita desde Ruby 3.4
gem "tailwindcss-ruby", "4.2.1"

group :jekyll_plugins do
  gem "jekyll-tailwindcss"
  gem "jekyll-sitemap"
  gem "jekyll-feed"
  gem "jekyll-redirect-from"
end

# Solo en Windows
platforms :windows do
  gem "tzinfo", ">= 1", "< 3"
  gem "tzinfo-data"
  gem "wdm", "~> 0.1"
end
