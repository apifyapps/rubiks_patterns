require 'bundler/setup'
require 'json'
require 'sinatra/base'
require 'haml'
require 'sass-embedded'
require './config'

class RubikPattern < Sinatra::Base
  get '/' do
    haml :index
  end

  # Mock of the APIfy endpoint, for testing while the real source is offline.
  # It answers in the same shape APIfy did: JSONP whose argument is a JSON
  # *string* holding an array of {"pattern": ...} objects, alternating
  # pattern name and pattern moves.
  get '/mock/rubiks_cube_patterns.json' do
    patterns = JSON.parse(File.read(settings.mock_patterns_file))
    payload = JSON.generate(JSON.generate(patterns))
    callback = params[:callback].to_s

    if callback.empty?
      content_type :json
      payload
    else
      halt 400, 'invalid callback' unless callback.match?(/\A[A-Za-z_$][\w$.]*\z/)
      content_type 'application/javascript'
      "#{callback}(#{payload});"
    end
  end

  # Replaces Sass::Plugin::Rack from the old Ruby Sass gem, which no longer
  # works. The SCSS is compiled with Dart Sass (sass-embedded) on request.
  get '/stylesheets/:name.css' do
    template = params[:name]
    pass unless File.exist?(File.join(settings.stylesheets, "#{template}.scss"))

    content_type :css
    scss template.to_sym, views: settings.stylesheets
  end
end
