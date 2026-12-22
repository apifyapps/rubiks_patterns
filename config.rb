require 'sinatra/base'

class RubikPattern < Sinatra::Base
  configure do
    enable :sessions
  end

  set :root, File.dirname(__FILE__)
  set :stylesheets, File.join(root, 'public', 'stylesheets', 'sass')

  # Where the browser loads the Rubik's cube patterns from (JSONP).
  # The original source is the APIfy API on apify.heroku.com, which is no
  # longer reachable now that Heroku's free dynos are gone. Set
  # PATTERNS_SOURCE=mock to use the bundled mock data in
  # data/rubiks_cube_patterns.json instead, or set it to another JSONP URL
  # that returns the same shape.
  APIFY_PATTERNS_URL = 'http://apify.heroku.com/api/rubiks_cube_patterns.json'
  MOCK_PATTERNS_URL = '/mock/rubiks_cube_patterns.json'

  set :patterns_url, lambda {
    case (source = ENV.fetch('PATTERNS_SOURCE', 'apify'))
    when 'apify', '' then APIFY_PATTERNS_URL
    when 'mock' then MOCK_PATTERNS_URL
    else source
    end
  }
  set :mock_patterns_file, File.join(root, 'data', 'rubiks_cube_patterns.json')
end
